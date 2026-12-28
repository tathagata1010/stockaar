import { gunzipSync } from "node:zlib";
import { loadSnapshot } from "@/lib/snapshot-store";

const HOUR = 3_600_000;
/**
 * The newer of the published file and the one that shipped, looked for once an hour on each
 * server. The files change once a day, and a file that is not there yet must not be asked for
 * by every visitor.
 */
export function heldFor<T extends object>(key: string, seed: { gz: string }, dayOf: (file: T) => string): () => Promise<T> {
  let now: T | null = null, until = 0, running: Promise<T> | null = null;
  const look = async () => {
    const saved = await loadSnapshot<T>(key, HOUR / 1_000).catch(() => null);
    now ??= JSON.parse(gunzipSync(Buffer.from(seed.gz, "base64")).toString("utf8")) as T;
    if (saved && dayOf(saved) > dayOf(now)) now = saved;
    until = Date.now() + HOUR;
    return now;
  };
  return async () => (now && until > Date.now() ? now : (running ??= look().finally(() => { running = null; })));
}
