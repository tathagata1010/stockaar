import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";

// Opens an address that someone else chose: an article link, a page the research agent wants to
// read. Plain fetch would open anything our server can reach, including machines on its own private
// network that hold keys (SSRF). This only connects to addresses on the public internet. The check
// is made on the address actually connected to, and again after every redirect, so a name that
// points inwards, or changes its mind between the check and the visit, gets nowhere.

const inward = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) inward.addSubnet(net, bits, "ipv4");
// Ways of writing an IPv4 address, or of tunnelling to one, inside an IPv6 address, and example ranges.
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) inward.addSubnet(net, bits, "ipv6");
/** All public IPv6 addresses are in here; everything outside is private, local or reserved. */
const outward6 = new BlockList();
outward6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return !inward.check(ip, "ipv4");
  return kind === 6 && outward6.check(ip, "ipv6") && !inward.check(ip, "ipv6");
}

class Refused extends Error {
  constructor() { super("address not allowed"); this.name = "Refused"; }
}

const lookup: LookupFunction = (host, options, done) => {
  dnsLookup(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "", 0);
    const all = found as LookupAddress[];
    if (!all.length || !all.every((a) => isPublicAddress(a.address))) return done(new Refused(), "", 0);
    if (options.all) return (done as unknown as (e: null, a: LookupAddress[]) => void)(null, all);
    done(null, all[0].address, all[0].family);
  });
};

/** A web address on the usual ports, with no login in it and no private address written out. */
export function publicUrl(raw: string | URL): URL | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || (url.port && url.port !== "80" && url.port !== "443")) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return isPublicAddress(host) ? url : null;
  return host.includes(".") && !/\.(local|localhost|internal|lan|home|corp)\.?$/i.test(host) ? url : null;
}

type Options = { headers?: Record<string, string>; timeoutMs: number; /** Reading stops here; what came before is kept. */ maxBytes: number };

export async function publicFetch(raw: string, { headers = {}, timeoutMs, maxBytes }: Options): Promise<Response> {
  const signal = AbortSignal.timeout(timeoutMs);
  let url = publicUrl(raw);
  for (let hop = 0; hop <= 5; hop++) {
    if (!url) throw new Refused();
    const res = await open(url, headers, signal), status = res.statusCode ?? 0, to = res.headers.location;
    if (status >= 300 && status < 400 && to) {
      res.destroy();
      url = URL.canParse(to, url) ? publicUrl(new URL(to, url)) : null;
      continue;
    }
    const body = await read(res, maxBytes);
    const type = res.headers["content-type"];
    return new Response(status === 204 || status === 304 ? null : new Uint8Array(body), { status, headers: type ? { "content-type": type } : {} });
  }
  throw new Error("too many redirects");
}

/** Sends something to an address someone else chose, and says only how it went. Follows no redirect. */
export async function publicPost(to: URL, headers: Record<string, string>, body: Uint8Array, timeoutMs: number): Promise<number> {
  const url = publicUrl(to);
  if (!url) throw new Refused();
  const res = await open(url, headers, AbortSignal.timeout(timeoutMs), body);
  res.destroy();
  return res.statusCode ?? 0;
}

function open(url: URL, headers: Record<string, string>, signal: AbortSignal, body?: Uint8Array): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    const send = url.protocol === "https:" ? https.request : http.request;
    // A connection of its own each time, so one opened elsewhere without the check is never reused.
    send(url, { method: body ? "POST" : "GET", headers: { ...headers, "accept-encoding": "gzip, deflate, br" }, lookup, agent: false, signal }, resolve).on("error", reject).end(body);
  });
}

async function read(res: http.IncomingMessage, maxBytes: number): Promise<Buffer> {
  const how = res.headers["content-encoding"]?.toLowerCase();
  const unpack = how === "gzip" || how === "x-gzip" ? zlib.createGunzip() : how === "br" ? zlib.createBrotliDecompress() : how === "deflate" ? zlib.createInflate() : null;
  if (unpack) res.on("error", (e) => unpack.destroy(e));
  const body: Readable = unpack ? res.pipe(unpack) : res, chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of body as AsyncIterable<Buffer>) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= maxBytes) break;
  }
  res.destroy();
  return Buffer.concat(chunks).subarray(0, maxBytes);
}
