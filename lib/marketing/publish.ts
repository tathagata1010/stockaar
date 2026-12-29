// Sends one post to every channel that has keys, once. What went out is written to
// memory straight away, so a run that fails halfway and is repeated picks up where
// it stopped instead of posting twice.
import { CARD_FORMATS } from "./card";
import { remember } from "./compose";
import { postViaBuffer, usesBuffer } from "./buffer";
import { configured, postBluesky, postDiscord, postInstagram, postLinkedIn, postMastodon, postTelegram, postX, postYouTube, type PostResult, type Video } from "./posters";
import type { Sent } from "./results";
import { postedKey, type Memory } from "./store";
import { AUTO_CHANNELS, type AutoChannel, type Post } from "./types";

export type Publish = { results: PostResult[]; memory: Memory };

export type PostMedia = {
  /** The 1200×630 picture most networks show. */
  landscape: Buffer | null;
  /** A phone-shaped screen recording, when the post has one. */
  video?: Video;
  /** Public addresses of the same files, for Instagram, which downloads them itself. */
  publicImageUrl?: string | null;
  publicVideoUrl?: string | null;
};

export async function publishPost(post: Post, media: PostMedia, memory: Memory, opts: { only?: AutoChannel[]; save: (m: Memory) => Promise<void> }): Promise<Publish> {
  const image = media.landscape ? { png: media.landscape, ...CARD_FORMATS.landscape } : null;
  const video = media.video ?? null;
  const results: PostResult[] = [];
  let mem = memory;
  for (const channel of AUTO_CHANNELS) {
    if (opts.only && !opts.only.includes(channel)) continue;
    // YouTube takes videos only; other posts are simply not sent there.
    if (channel === "youtube" && !video) continue;
    const ready = configured(channel);
    if (ready !== true) {
      results.push({ channel, ok: false, skipped: String(ready) });
      continue;
    }
    const key = postedKey(post.date, post.id, channel);
    if (mem.posted[key]) {
      results.push({ channel, ok: true, skipped: `already posted at ${mem.posted[key]}` });
      continue;
    }
    const r =
      channel === "telegram" ? await postTelegram(post, image, video)
      : channel === "discord" ? await postDiscord(post, image)
      : channel === "bluesky" ? await postBluesky(post, image)
      : channel === "mastodon" ? await postMastodon(post, image, `bazaardots-${key}`, video)
      : (channel === "x" || channel === "linkedin") && usesBuffer() ? await postViaBuffer(channel, post, image, { video })
      : channel === "linkedin" ? await postLinkedIn(post, image)
      : channel === "instagram" ? await postInstagram(post, { videoUrl: video?.mime === "video/mp4" ? media.publicVideoUrl : null, cover: video?.cover, imageUrl: media.publicImageUrl })
      : channel === "youtube" ? await postYouTube(post, video!)
      : await postX(post);
    results.push(r);
    if (r.ok && !r.skipped) {
      const at = new Date().toISOString();
      const entry: Sent = { date: post.date, post: post.id, channel, ref: r.ref ?? "", ...(r.url ? { url: r.url } : {}), at, traits: { kind: post.id, ...post.traits } };
      mem = remember({ ...mem, sent: [...mem.sent, entry], posted: { ...mem.posted, [key]: at } }, post);
      await opts.save(mem);
    }
  }
  return { results, memory: mem };
}
