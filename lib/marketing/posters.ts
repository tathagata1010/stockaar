// Posting to networks with a free API. Each one reads its keys from the
// environment and is skipped when they are missing. Errors never include keys.
import crypto from "node:crypto";
import fs from "node:fs";
import { usesBuffer } from "./buffer";
import { videoTags } from "./channels";
import { displayLink } from "./links";
import type { AutoChannel, Post } from "./types";

export type PostResult = { channel: AutoChannel; ok: boolean; skipped?: string; url?: string; error?: string;
  /** The network's own id for the post, for reading its results later. */
  ref?: string };
type Image = { png: Buffer; width: number; height: number } | null;

const env = (k: string) => (process.env[k] ?? "").trim();

/** Which channels have keys. Buffer's key covers X, LinkedIn and Facebook. X's own API also needs X_POSTING=on, because it charges for every post. */
export function configured(channel: AutoChannel): boolean | string {
  switch (channel) {
    case "telegram": return !!(env("TELEGRAM_BOT_TOKEN") && env("TELEGRAM_CHANNEL_ID")) || "TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID not set";
    case "discord": return /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(env("DISCORD_WEBHOOK_URL")) || "DISCORD_WEBHOOK_URL not set";
    case "bluesky": return !!(env("BLUESKY_HANDLE") && env("BLUESKY_APP_PASSWORD")) || "BLUESKY_HANDLE and BLUESKY_APP_PASSWORD not set";
    case "mastodon": return !!(env("MASTODON_INSTANCE") && env("MASTODON_ACCESS_TOKEN")) || "MASTODON_INSTANCE and MASTODON_ACCESS_TOKEN not set";
    case "x":
      if (usesBuffer()) return true;
      if (!(env("X_API_KEY") && env("X_API_SECRET") && env("X_ACCESS_TOKEN") && env("X_ACCESS_SECRET"))) return "BUFFER_API_KEY not set (nor X's own keys)";
      return env("X_POSTING") === "on" || "X_POSTING is not 'on' (X charges per post)";
    case "linkedin":
      if (usesBuffer()) return true;
      return !!(env("LINKEDIN_ACCESS_TOKEN") && env("LINKEDIN_AUTHOR_URN")) || "BUFFER_API_KEY not set (nor LINKEDIN_ACCESS_TOKEN and LINKEDIN_AUTHOR_URN)";
    case "facebook": return usesBuffer() || "BUFFER_API_KEY not set";
    case "instagram":
      if (!(env("INSTAGRAM_USER_ID") && env("INSTAGRAM_ACCESS_TOKEN"))) return "INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN not set";
      return !!env("MARKETING_MEDIA_BASE_URL") || "MARKETING_MEDIA_BASE_URL not set (Instagram fetches pictures and videos from a public address)";
    case "youtube":
      return !!(env("YOUTUBE_CLIENT_ID") && env("YOUTUBE_CLIENT_SECRET") && env("YOUTUBE_REFRESH_TOKEN")) || "YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN not set";
  }
}

async function failText(res: Response): Promise<string> {
  const body = await res.text().catch(() => "");
  return `${res.status} ${body.replace(/\s+/g, " ").slice(0, 200)}`;
}

const pngBlob = (png: Buffer) => new Blob([new Uint8Array(png)], { type: "image/png" });

// ---------------------------------------------------------------- Telegram

export type Video = { file: string; mime: "video/mp4" | "video/webm"; /** The moment for the cover, in ms. */ cover?: number } | null;

const videoBlob = (v: NonNullable<Video>) => new Blob([new Uint8Array(fs.readFileSync(v.file))], { type: v.mime });

export async function postTelegram(post: Post, image: Image, video: Video = null): Promise<PostResult> {
  const api = `https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}`;
  const chat = env("TELEGRAM_CHANNEL_ID");
  const text = post.channels.telegram.text;
  const call = async (method: string, body: FormData | object) => {
    const res = await fetch(`${api}/${method}`, body instanceof FormData ? { method: "POST", body } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: { message_id?: number }; description?: string } | null;
    if (!json?.ok) throw new Error(`${method}: ${res.status} ${json?.description ?? ""}`.trim());
    return json.result?.message_id;
  };
  try {
    let id: number | undefined;
    if (video) {
      const form = new FormData();
      form.set("chat_id", chat);
      form.set("caption", text.length <= 1024 ? text : post.headline.slice(0, 1000));
      form.set("supports_streaming", "true");
      form.set("video", videoBlob(video), video.mime === "video/mp4" ? "bazaardots.mp4" : "bazaardots.webm");
      id = await call("sendVideo", form);
      if (text.length > 1024) id = await call("sendMessage", { chat_id: chat, text, link_preview_options: { is_disabled: true } });
    } else if (image) {
      const form = new FormData();
      form.set("chat_id", chat);
      // A photo caption holds 1,024 characters; longer posts go as a picture and then the text.
      form.set("caption", text.length <= 1024 ? text : post.headline.slice(0, 1000));
      form.set("photo", pngBlob(image.png), "card.png");
      id = await call("sendPhoto", form);
      if (text.length > 1024) id = await call("sendMessage", { chat_id: chat, text, link_preview_options: { is_disabled: true } });
    } else {
      id = await call("sendMessage", { chat_id: chat, text });
    }
    return { channel: "telegram", ok: true, url: chat.startsWith("@") && id ? `https://t.me/${chat.slice(1)}/${id}` : undefined };
  } catch (e) {
    return { channel: "telegram", ok: false, error: (e as Error).message.replace(env("TELEGRAM_BOT_TOKEN"), "***") };
  }
}

// ---------------------------------------------------------------- Discord

export async function postDiscord(post: Post, image: Image): Promise<PostResult> {
  const form = new FormData();
  form.set("payload_json", JSON.stringify({ content: post.channels.discord.text, allowed_mentions: { parse: [] } }));
  if (image) form.set("files[0]", pngBlob(image.png), "card.png");
  const res = await fetch(`${env("DISCORD_WEBHOOK_URL")}?wait=true`, { method: "POST", body: form }).catch((e: Error) => e);
  if (res instanceof Error) return { channel: "discord", ok: false, error: res.message };
  return res.ok ? { channel: "discord", ok: true } : { channel: "discord", ok: false, error: await failText(res) };
}

// ---------------------------------------------------------------- Bluesky

type Facet = { index: { byteStart: number; byteEnd: number }; features: ({ $type: "app.bsky.richtext.facet#link"; uri: string } | { $type: "app.bsky.richtext.facet#tag"; tag: string })[] };

/** Shows the link in its short form and makes it and each hashtag clickable. Offsets are in UTF-8 bytes. */
export function blueskyRichText(text: string, link: string): { text: string; facets: Facet[] } {
  const shown = displayLink(link);
  const parts = text.split(link);
  let out = "";
  const facets: Facet[] = [];
  parts.forEach((part, i) => {
    out += part;
    if (i < parts.length - 1) {
      const start = Buffer.byteLength(out);
      out += shown;
      facets.push({ index: { byteStart: start, byteEnd: Buffer.byteLength(out) }, features: [{ $type: "app.bsky.richtext.facet#link", uri: link }] });
    }
  });
  for (const m of out.matchAll(/(^|\s)#([A-Za-z][A-Za-z0-9]{1,63})/g)) {
    const start = Buffer.byteLength(out.slice(0, m.index! + m[1].length));
    facets.push({ index: { byteStart: start, byteEnd: start + Buffer.byteLength(`#${m[2]}`) }, features: [{ $type: "app.bsky.richtext.facet#tag", tag: m[2] }] });
  }
  return { text: out, facets };
}

export async function postBluesky(post: Post, image: Image): Promise<PostResult> {
  const service = (env("BLUESKY_SERVICE") || "https://bsky.social").replace(/\/+$/, "");
  const xrpc = (name: string) => `${service}/xrpc/${name}`;
  try {
    const login = await fetch(xrpc("com.atproto.server.createSession"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: env("BLUESKY_HANDLE"), password: env("BLUESKY_APP_PASSWORD") }) });
    if (!login.ok) throw new Error(`sign-in: ${await failText(login)}`);
    const { accessJwt, did, handle } = (await login.json()) as { accessJwt: string; did: string; handle: string };
    const auth = { Authorization: `Bearer ${accessJwt}` };

    let embed: object | undefined;
    // Bluesky refuses pictures over about 1 MB; ours are far smaller, but check.
    if (image && image.png.length < 950_000) {
      const up = await fetch(xrpc("com.atproto.repo.uploadBlob"), { method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: new Uint8Array(image.png) });
      if (!up.ok) throw new Error(`picture: ${await failText(up)}`);
      const { blob } = (await up.json()) as { blob: unknown };
      embed = { $type: "app.bsky.embed.images", images: [{ alt: post.alt.slice(0, 1000), image: blob, aspectRatio: { width: image.width, height: image.height } }] };
    }

    const v = post.channels.bluesky;
    let root: { uri: string; cid: string } | null = null;
    let parent: { uri: string; cid: string } | null = null;
    for (const [i, raw] of [v.text, ...(v.thread ?? [])].entries()) {
      const rich = blueskyRichText(raw, v.link);
      const record = {
        $type: "app.bsky.feed.post",
        text: rich.text,
        facets: rich.facets,
        langs: [post.lang ?? "en"],
        createdAt: new Date().toISOString(),
        ...(i === 0 && embed ? { embed } : {}),
        ...(root && parent ? { reply: { root, parent } } : {}),
      };
      const res = await fetch(xrpc("com.atproto.repo.createRecord"), { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ repo: did, collection: "app.bsky.feed.post", record }) });
      if (!res.ok) throw new Error(`post ${i + 1}: ${await failText(res)}`);
      const ref = (await res.json()) as { uri: string; cid: string };
      root ??= ref;
      parent = ref;
    }
    return { channel: "bluesky", ok: true, ref: root?.uri, url: root ? `https://bsky.app/profile/${handle}/post/${root.uri.split("/").pop()}` : undefined };
  } catch (e) {
    return { channel: "bluesky", ok: false, error: (e as Error).message };
  }
}

// ---------------------------------------------------------------- Mastodon

export async function postMastodon(post: Post, image: Image, idempotencyKey: string, video: Video = null): Promise<PostResult> {
  const base = env("MASTODON_INSTANCE").replace(/\/+$/, "");
  const auth = { Authorization: `Bearer ${env("MASTODON_ACCESS_TOKEN")}` };
  try {
    const mediaIds: string[] = [];
    const clip = video?.mime === "video/mp4" ? video : null;
    if (clip || image) {
      const form = new FormData();
      if (clip) form.set("file", videoBlob(clip), "video.mp4");
      else form.set("file", pngBlob(image!.png), "card.png");
      form.set("description", post.alt.slice(0, 1500));
      const up = await fetch(`${base}/api/v2/media`, { method: "POST", headers: auth, body: form });
      if (!up.ok) throw new Error(`${clip ? "video" : "picture"}: ${await failText(up)}`);
      const media = (await up.json()) as { id: string; url: string | null };
      // 202 means the server is still processing the file; wait for it. A video takes longer.
      for (let i = 0; i < (clip ? 30 : 5) && up.status === 202 && !media.url; i++) {
        await new Promise((r) => setTimeout(r, clip ? 3000 : 1000));
        const check = await fetch(`${base}/api/v1/media/${media.id}`, { headers: auth });
        if (check.status === 200) break;
      }
      mediaIds.push(media.id);
    }
    // The same key on a repeated run makes Mastodon return the first post instead of a copy.
    const res = await fetch(`${base}/api/v1/statuses`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ status: post.channels.mastodon.text, media_ids: mediaIds, visibility: "public", language: post.lang ?? "en" }),
    });
    if (!res.ok) throw new Error(await failText(res));
    const json = (await res.json()) as { id?: string; url?: string };
    return { channel: "mastodon", ok: true, ref: json.id, url: json.url };
  } catch (e) {
    return { channel: "mastodon", ok: false, error: (e as Error).message };
  }
}

// ---------------------------------------------------------------- X (paid API, off unless X_POSTING=on)

const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** OAuth 1.0a header for a JSON request: the body is not part of the signature. */
export function oauthHeader(method: string, url: string, keys: { key: string; secret: string; token: string; tokenSecret: string }, nonce = crypto.randomBytes(16).toString("hex"), timestamp = Math.floor(Date.now() / 1000).toString()): string {
  const params: Record<string, string> = {
    oauth_consumer_key: keys.key,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_token: keys.token,
    oauth_version: "1.0",
  };
  const u = new URL(url);
  const all = { ...params, ...Object.fromEntries(u.searchParams) };
  const paramString = Object.keys(all).sort().map((k) => `${enc(k)}=${enc(all[k])}`).join("&");
  const base = [method.toUpperCase(), enc(`${u.origin}${u.pathname}`), enc(paramString)].join("&");
  const signature = crypto.createHmac("sha1", `${enc(keys.secret)}&${enc(keys.tokenSecret)}`).update(base).digest("base64");
  return `OAuth ${Object.entries({ ...params, oauth_signature: signature }).map(([k, v]) => `${enc(k)}="${enc(v)}"`).join(", ")}`;
}

export async function postX(post: Post): Promise<PostResult> {
  const url = "https://api.x.com/2/tweets";
  const keys = { key: env("X_API_KEY"), secret: env("X_API_SECRET"), token: env("X_ACCESS_TOKEN"), tokenSecret: env("X_ACCESS_SECRET") };
  const v = post.channels.x;
  let first: string | null = null;
  let parent: string | null = null;
  try {
    for (const [i, text] of [v.text, ...(v.thread ?? [])].entries()) {
      const res: Response = await fetch(url, {
        method: "POST",
        headers: { Authorization: oauthHeader("POST", url, keys), "Content-Type": "application/json" },
        body: JSON.stringify({ text, ...(parent ? { reply: { in_reply_to_tweet_id: parent } } : {}) }),
      });
      if (!res.ok) throw new Error(`post ${i + 1}: ${await failText(res)}`);
      const id: string | null = ((await res.json()) as { data?: { id?: string } }).data?.id ?? null;
      if (!id) throw new Error(`post ${i + 1}: no id returned`);
      first ??= id;
      parent = id;
    }
    return { channel: "x", ok: true, url: first ? `https://x.com/i/web/status/${first}` : undefined };
  } catch (e) {
    return { channel: "x", ok: false, error: (e as Error).message };
  }
}


// ---------------------------------------------------------------- YouTube (Shorts, through the Data API)

export async function postYouTube(post: Post, video: NonNullable<Video>): Promise<PostResult> {
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: env("YOUTUBE_CLIENT_ID"), client_secret: env("YOUTUBE_CLIENT_SECRET"), refresh_token: env("YOUTUBE_REFRESH_TOKEN"), grant_type: "refresh_token" }),
    });
    if (!tokenRes.ok) throw new Error(`sign-in: ${await failText(tokenRes)}`);
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const bytes = fs.readFileSync(video.file);
    const v = post.channels.youtube;
    const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": video.mime, "X-Upload-Content-Length": String(bytes.length) },
      body: JSON.stringify({
        snippet: { title: v.title, description: v.text, tags: videoTags(post), categoryId: "27", defaultLanguage: post.lang ?? "en", ...(post.lang ? { defaultAudioLanguage: post.lang } : {}) },
        status: { privacyStatus: env("YOUTUBE_PRIVACY") || "public", selfDeclaredMadeForKids: false },
      }),
    });
    const location = init.headers.get("location");
    if (!init.ok || !location) throw new Error(`start upload: ${await failText(init)}`);
    const put = await fetch(location, { method: "PUT", headers: { "Content-Type": video.mime }, body: new Uint8Array(bytes) });
    if (!put.ok) throw new Error(`upload: ${await failText(put)}`);
    const json = (await put.json()) as { id?: string; status?: { privacyStatus?: string } };
    // A Google project that has not passed YouTube's audit may have its uploads locked to private.
    const note = json.status?.privacyStatus && json.status.privacyStatus !== (env("YOUTUBE_PRIVACY") || "public") ? ` (YouTube set it to ${json.status.privacyStatus})` : "";
    return { channel: "youtube", ok: true, ref: json.id, url: json.id ? `https://youtube.com/shorts/${json.id}${note}` : undefined };
  } catch (e) {
    return { channel: "youtube", ok: false, error: (e as Error).message };
  }
}

// ---------------------------------------------------------------- Instagram (Reels and pictures, official API)

/** Instagram downloads the media itself, so it must be at a public address. */
export async function postInstagram(post: Post, media: { videoUrl?: string | null; /** Which moment is the cover, in ms. */ cover?: number; imageUrl?: string | null }): Promise<PostResult> {
  const base = `https://${env("INSTAGRAM_GRAPH_HOST") || "graph.instagram.com"}/${env("INSTAGRAM_GRAPH_VERSION") || "v23.0"}`;
  const user = env("INSTAGRAM_USER_ID");
  const token = env("INSTAGRAM_ACCESS_TOKEN");
  const call = async (pathAndQuery: string, init?: RequestInit) => {
    const res = await fetch(`${base}/${pathAndQuery}`, init);
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
    if (!res.ok || json.error) throw new Error(`${res.status} ${json.error?.message ?? ""}`.trim());
    return json;
  };
  try {
    const params = new URLSearchParams({ caption: post.channels.instagram.text, access_token: token });
    if (media.videoUrl) {
      params.set("media_type", "REELS");
      params.set("video_url", media.videoUrl);
      params.set("share_to_feed", "true");
      if (media.cover) params.set("thumb_offset", String(media.cover));
    } else if (media.imageUrl) params.set("image_url", media.imageUrl);
    else return { channel: "instagram", ok: false, skipped: "no public picture or video for this post" };
    const container = (await call(`${user}/media`, { method: "POST", body: params })) as { id: string };
    // Videos are processed before they can be published.
    for (let i = 0; i < 60; i++) {
      const st = (await call(`${container.id}?fields=status_code&access_token=${encodeURIComponent(token)}`)) as { status_code?: string };
      if (st.status_code === "FINISHED" || (!media.videoUrl && !st.status_code)) break;
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error(`Instagram could not process the ${media.videoUrl ? "video" : "picture"}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
    const published = (await call(`${user}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: container.id, access_token: token }) })) as { id: string };
    const link = (await call(`${published.id}?fields=permalink&access_token=${encodeURIComponent(token)}`).catch(() => ({}))) as { permalink?: string };
    return { channel: "instagram", ok: true, ref: published.id, url: link.permalink };
  } catch (e) {
    return { channel: "instagram", ok: false, error: (e as Error).message.replace(token, "***") };
  }
}

// ---------------------------------------------------------------- LinkedIn (Posts API)

/** LinkedIn treats these characters as markup in post text, so each is escaped. */
export const escapeLinkedIn = (text: string) => text.replace(/[\\|{}@[\]()<>#*_~]/g, (c) => `\\${c}`);

/** LinkedIn's API wants a recent version (YYYYMM); three months back is always still supported. */
export function linkedInVersion(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, 1));
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function postLinkedIn(post: Post, image: Image): Promise<PostResult> {
  const author = env("LINKEDIN_AUTHOR_URN");
  const headers = { Authorization: `Bearer ${env("LINKEDIN_ACCESS_TOKEN")}`, "LinkedIn-Version": env("LINKEDIN_VERSION") || linkedInVersion(), "X-Restli-Protocol-Version": "2.0.0", "Content-Type": "application/json" };
  try {
    let content: object | undefined;
    if (image) {
      const init = await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", { method: "POST", headers, body: JSON.stringify({ initializeUploadRequest: { owner: author } }) });
      if (!init.ok) throw new Error(`picture: ${await failText(init)}`);
      const { value } = (await init.json()) as { value: { uploadUrl: string; image: string } };
      const up = await fetch(value.uploadUrl, { method: "PUT", headers: { Authorization: headers.Authorization }, body: new Uint8Array(image.png) });
      if (!up.ok) throw new Error(`picture upload: ${await failText(up)}`);
      content = { media: { title: post.card.title, id: value.image, altText: post.alt.slice(0, 4000) } };
    }
    const res = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers,
      body: JSON.stringify({
        author,
        commentary: escapeLinkedIn(post.channels.linkedin.text),
        visibility: "PUBLIC",
        distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
        ...(content ? { content } : {}),
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    });
    if (!res.ok) throw new Error(await failText(res));
    const urn = res.headers.get("x-restli-id");
    return { channel: "linkedin", ok: true, url: urn ? `https://www.linkedin.com/feed/update/${urn}` : undefined };
  } catch (e) {
    return { channel: "linkedin", ok: false, error: (e as Error).message };
  }
}
