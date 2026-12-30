// X, LinkedIn and Facebook through Buffer (buffer.com). X charges for every post through its
// own API, and LinkedIn and Facebook let an app post as a page only after approving it;
// Buffer's free plan covers all three. Its limits: 3 accounts, 10 waiting posts each, and 1,000 requests per
// account every 30 days, after which it answers 429 (it never charges by itself). A post
// here takes two to four requests. Docs: developers.buffer.com
import fs from "node:fs";
import type { Counts } from "./results";
import type { PostResult, Video } from "./posters";
import type { Post } from "./types";

const API = "https://api.buffer.com";
const UPLOADS = "https://uploads.buffer.com/uploads";
/** How long to wait before each look at whether the network took the post. */
const LOOKS_MS = [5_000, 10_000, 20_000];

export const BUFFER_CHANNELS = ["x", "linkedin", "facebook"] as const;
export type BufferChannel = (typeof BUFFER_CHANNELS)[number];
export const isBufferChannel = (c: string): c is BufferChannel => (BUFFER_CHANNELS as readonly string[]).includes(c);
const NETWORK = { x: { service: "twitter", name: "X" }, linkedin: { service: "linkedin", name: "LinkedIn" }, facebook: { service: "facebook", name: "Facebook" } } as const;

const key = () => (process.env.BUFFER_API_KEY ?? "").trim();
export const usesBuffer = () => !!key();

export type BufferAccount = { id: string; organizationId: string; name: string; service: string; type: string; isDisconnected: boolean; isLocked: boolean };

/** An error in words that never hold the key. */
const said = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e);
  return (key() ? text.split(key()).join("***") : text).replace(/\s+/g, " ").slice(0, 240);
};

function limitReached(res: Response): Error {
  const wait = Number(res.headers.get("retry-after"));
  return new Error(`Buffer's request limit is reached${wait > 0 ? `; free again in ${wait < 3_600 ? `${Math.ceil(wait / 60)} min` : `${Math.ceil(wait / 3_600)} h`}` : ""}`);
}

async function ask<T>(query: string, variables: object = {}): Promise<T> {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key()}` },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status === 429) throw limitReached(res);
  const json = (await res.json().catch(() => null)) as { data?: T; errors?: { message?: string; extensions?: { code?: string } }[] } | null;
  const error = json?.errors?.[0];
  if (error) throw new Error(`Buffer: ${error.message ?? "error"}${error.extensions?.code ? ` (${error.extensions.code})` : ""}`);
  if (!res.ok || !json?.data) throw new Error(`Buffer: ${res.status}`);
  return json.data;
}

let known: { key: string; accounts: Promise<BufferAccount[]> } | null = null;

/** The social accounts connected in Buffer. Read once per run. */
export function bufferAccounts(): Promise<BufferAccount[]> {
  if (known?.key === key()) return known.accounts;
  const accounts = (async () => {
    const { account } = await ask<{ account: { organizations: { id: string }[] } }>("query { account { organizations { id } } }");
    const out: BufferAccount[] = [];
    for (const o of account.organizations) {
      const { channels } = await ask<{ channels: Omit<BufferAccount, "organizationId">[] }>(
        "query Channels($id: OrganizationId!) { channels(input: { organizationId: $id }) { id name service type isDisconnected isLocked } }",
        { id: o.id },
      );
      out.push(...channels.map((c) => ({ ...c, organizationId: o.id })));
    }
    return out;
  })();
  known = { key: key(), accounts };
  // A failed look-up is tried again for the next post.
  accounts.catch(() => (known = null));
  return accounts;
}

/**
 * The one account to post to, or why there is none. LinkedIn and Facebook posts go to a page
 * only: a personal profile or a group connected in Buffer is never posted to.
 */
export function pickAccount(channel: BufferChannel, accounts: BufferAccount[]): { account: BufferAccount } | { skipped: string } | { error: string } {
  const { service, name } = NETWORK[channel];
  const all = accounts.filter((a) => a.service === service);
  if (!all.length) return { skipped: `no ${name} account is connected in Buffer` };
  const ours = channel !== "x" ? all.filter((a) => a.type === "page") : all;
  if (!ours.length) return { skipped: `Buffer has a ${channel === "linkedin" ? "personal LinkedIn profile" : `${name} ${all[0].type}`} but no ${name} page; connect the page` };
  if (ours.length > 1) return { skipped: `Buffer has ${ours.length} ${name} accounts; keep only the one to post to` };
  if (ours[0].isDisconnected || ours[0].isLocked) return { error: `${name} needs to be ${ours[0].isLocked ? "unlocked" : "connected again"} in Buffer` };
  return { account: ours[0] };
}

/** Uploads are kept by file, so the networks share one. */
const uploaded = new Map<Buffer | string, Promise<string>>();

/** A picture's bytes, or the path of an MP4 (Buffer takes up to 100 MB in one request; ours are a few). */
function upload(file: Buffer | string, organizationId: string): Promise<string> {
  const before = uploaded.get(file);
  if (before) return before;
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  const id = (async () => {
    const bytes = typeof file === "string" ? fs.readFileSync(file) : file;
    const res = await fetch(UPLOADS, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key()}`,
        "Tus-Resumable": "1.0.0",
        "Content-Type": "application/offset+octet-stream",
        "Upload-Length": String(bytes.length),
        "Upload-Metadata": `filename ${b64(typeof file === "string" ? "video.mp4" : "card.png")},organizationId ${b64(organizationId)}`,
      },
      body: new Uint8Array(bytes),
      signal: AbortSignal.timeout(typeof file === "string" ? 180_000 : 60_000),
    });
    if (res.status === 429) throw limitReached(res);
    const json = (await res.json().catch(() => null)) as { id?: string; error?: string } | null;
    if (!res.ok || !json?.id) throw new Error(`${typeof file === "string" ? "video" : "picture"}: ${res.status} ${json?.error ?? ""}`.trim());
    return json.id;
  })();
  uploaded.set(file, id);
  id.catch(() => uploaded.delete(file));
  return id;
}

type Sent = { id: string; status: string; externalLink: string | null; error: { message: string } | null };

/**
 * Posts now, then looks a few times whether the network took it. With `draft` it only
 * saves a draft in Buffer, which tests the key and the picture without anything going out.
 */
export async function postViaBuffer(channel: BufferChannel, post: Post, image: { png: Buffer } | null, opts: { draft?: boolean; looks?: number[]; video?: Video } = {}): Promise<PostResult> {
  let created: Sent;
  try {
    const picked = pickAccount(channel, await bufferAccounts());
    if ("skipped" in picked) return { channel, ok: false, skipped: picked.skipped };
    if ("error" in picked) return { channel, ok: false, error: picked.error };
    const { account } = picked;
    const clip = opts.video?.mime === "video/mp4" ? opts.video.file : null;
    const assets = clip ? [{ video: { id: await upload(clip, account.organizationId) } }] : image ? [{ image: { id: await upload(image.png, account.organizationId), metadata: { altText: post.alt.slice(0, 1000) } } }] : [];
    // Facebook must be told what kind of post it is; it shows an upright clip as a Reel.
    const metadata = channel === "facebook" ? { facebook: { type: clip ? "reel" : "post" } } : null;
    const { createPost } = await ask<{ createPost: { post?: Sent; message?: string } }>(
      "mutation Create($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id status externalLink error { message } } } ... on MutationError { message } } }",
      { input: { channelId: account.id, text: post.channels[channel].text, mode: "shareNow", schedulingType: "automatic", assets, ...(metadata ? { metadata } : {}), ...(opts.draft ? { saveToDraft: true } : {}) } },
    );
    if (!createPost.post) return { channel, ok: false, error: said(`Buffer: ${createPost.message ?? "refused the post"}`) };
    created = createPost.post;
  } catch (e) {
    return { channel, ok: false, error: said(e) };
  }
  if (opts.draft) return { channel, ok: true, url: "(draft in Buffer, not published)" };

  // Buffer has the post now. Unless it says the network refused it, count it as sent, so that
  // it is never posted twice.
  for (const ms of opts.looks ?? LOOKS_MS) {
    if (created.status === "sent" || created.status === "error") break;
    await new Promise((r) => setTimeout(r, ms));
    const now = await ask<{ post: Sent }>("query Look($id: PostId!) { post(input: { id: $id }) { id status externalLink error { message } } }", { id: created.id }).catch(() => null);
    if (now?.post) created = now.post;
  }
  if (created.status === "error") return { channel, ok: false, error: said(`${NETWORK[channel].name} refused it: ${created.error?.message ?? "no reason given"}`) };
  return { channel, ok: true, ref: created.id, url: created.externalLink ?? (created.status === "sent" ? undefined : "(Buffer is still sending it)") };
}

/** How posts sent through Buffer did, all in one request. Buffer refreshes its figures once a day. */
export async function bufferCounts(ids: string[]): Promise<Map<string, Counts>> {
  const some = ids.slice(0, 40);
  if (!some.length) return new Map();
  const query = `query Counts(${some.map((_, i) => `$p${i}: PostId!`).join(", ")}) { ${some.map((_, i) => `p${i}: post(input: { id: $p${i} }) { id metrics { type value } }`).join(" ")} }`;
  const data = await ask<Record<string, { id: string; metrics: { type: string; value: number }[] | null } | null>>(query, Object.fromEntries(some.map((id, i) => [`p${i}`, id])));
  return new Map(Object.values(data).flatMap((p) => {
    if (!p?.metrics) return [];
    const of = (...types: string[]) => { const m = p.metrics!.filter((x) => types.includes(x.type)); return m.length ? m.reduce((n, x) => n + x.value, 0) : undefined; };
    return [[p.id, { views: of("views") ?? of("impressions"), likes: of("reactions"), comments: of("comments"), shares: of("reposts", "shares", "quotes"), saves: of("saves") }] as const];
  }));
}
