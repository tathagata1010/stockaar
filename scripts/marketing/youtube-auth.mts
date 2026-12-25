// One-time: gets a YouTube upload refresh token and writes it into .env.local as
// YOUTUBE_REFRESH_TOKEN. It never prints the token.
//
//   1. Put YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET (an OAuth client of type
//      "Desktop app") into .env.local.
//   2. node node_modules/tsx/dist/cli.mjs scripts/marketing/youtube-auth.mts
//   3. Open the address it prints, signed in as the channel's Google account, and allow.
//
// Then copy the three YOUTUBE_* values into the repository's GitHub secrets.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { config } from "dotenv";

const ENV_FILE = ".env.local";
config({ path: ENV_FILE, quiet: true });
const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
if (!clientId || !clientSecret) {
  console.error(`Put YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in ${ENV_FILE} first.`);
  process.exit(2);
}

// Uploading, and reading back how each video did.
const SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";
const state = crypto.randomBytes(16).toString("hex");
const verifier = crypto.randomBytes(48).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

/** Sets or replaces one KEY=value line, keeping the rest of the file as it is. */
function writeEnv(key: string, value: string) {
  const text = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
  const line = `${key}=${value}`;
  const re = new RegExp(`^${key}=.*$`, "m");
  const next = re.test(text) ? text.replace(re, line) : `${text}${text.endsWith("\n") || !text ? "" : "\n"}${line}\n`;
  fs.writeFileSync(ENV_FILE, next);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.pathname !== "/") return void res.writeHead(404).end();
  const done = (status: number, message: string) => {
    res.writeHead(status, { "content-type": "text/plain; charset=utf-8" }).end(message);
    console.log(message);
    server.close();
    process.exit(status === 200 ? 0 : 1);
  };
  if (url.searchParams.get("state") !== state) return done(400, "The answer did not match this request; run the script again.");
  const error = url.searchParams.get("error");
  if (error) return done(400, `Google said: ${error}. Nothing was saved.`);
  const code = url.searchParams.get("code");
  if (!code) return done(400, "No code came back; run the script again.");
  const { port } = server.address() as AddressInfo;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: `http://127.0.0.1:${port}`, grant_type: "authorization_code", code_verifier: verifier }),
  });
  const json = (await tokenRes.json().catch(() => ({}))) as { refresh_token?: string; error?: string; error_description?: string };
  if (!tokenRes.ok || !json.refresh_token) return done(500, `No refresh token: ${json.error ?? tokenRes.status} ${json.error_description ?? ""}`.trim());
  writeEnv("YOUTUBE_REFRESH_TOKEN", json.refresh_token);
  done(200, `Saved YOUTUBE_REFRESH_TOKEN in ${ENV_FILE}. You can close this tab.`);
});

server.listen(0, "127.0.0.1", () => {
  const { port } = server.address() as AddressInfo;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  for (const [k, v] of Object.entries({
    client_id: clientId,
    redirect_uri: `http://127.0.0.1:${port}`,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  })) auth.searchParams.set(k, v);
  console.log(`Open this address, signed in as the channel's Google account, and allow both permissions (upload, and view your videos' results):\n\n${auth}\n\nWaiting for Google (5 minutes)...`);
  setTimeout(() => {
    console.log("Timed out; run the script again.");
    process.exit(1);
  }, 5 * 60_000).unref();
});
