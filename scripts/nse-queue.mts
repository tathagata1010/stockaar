// One slow queue for the bulk scripts' requests to NSE, shared by every script that is running. NSE refuses a computer that
// asks too fast, and a refusal looks like a missing filing if nobody checks. So requests
// start a fixed time apart, a refusal is never taken for "no filing", and after a few in a
// row the run stops, keeps its progress and leaves NSE alone for an hour.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REST_MS = 60 * 60_000;
const IN_A_ROW = 3;
/** Turns one script may hold ahead of time. With more, a script reading 200 files at once makes the others wait minutes for one. */
const AHEAD = 2;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Not read, which is never the same as nothing filed. Leave it for the next run. */
export class NotRead extends Error {}
export class NseRefused extends NotRead {}

/** What a run says about the ones it left. */
export const leftWords = (queue: { stopped: boolean }, n: number, what = "companies") => `${queue.stopped ? "NSE refused us" : "some did not load"}, ${n} ${what} left for the next run`;

/** The text of a filing's PDF, in its turn. Null when it holds none; throws when it was not read. */
export function pdfReader<T = string>(queue: ReturnType<typeof nseQueue>, fetchPdfText: (url: string, onMiss?: (why: "refused" | "failed") => void) => Promise<T | null>) {
  const once = (url: string) => queue.run(async () => {
    const miss: { why?: "refused" | "failed" } = {};
    const text = await fetchPdfText(url, (why) => { miss.why = why; });
    if (miss.why) throw miss.why === "refused" ? new NseRefused(url) : new NotRead(url);
    return text;
  });
  // A slow or broken answer gets a second turn.
  return (url: string) => once(url).catch((e) => { if (e instanceof NseRefused || !(e instanceof NotRead)) throw e; return once(url); });
}

/**
 * The time of this request's turn. The next free turn is kept in a file, so two scripts
 * running side by side still ask one at a time. Making a folder is the lock: only one can.
 */
async function claimTurn(file: string, gapMs: number): Promise<number> {
  const lock = `${file}.lock`;
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch {
      // Left behind by a script that was stopped at the wrong moment.
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 5_000) fs.rmdirSync(lock); } catch { /* Just released. */ }
      await pause(5 + Math.random() * 20);
    }
  }
  try {
    const held = fs.existsSync(file) ? Number(fs.readFileSync(file, "utf8")) : 0;
    const now = Date.now();
    const at = held > now && held < now + 5 * 60_000 ? held : now;
    fs.writeFileSync(file, String(at + gapMs));
    return at;
  } finally { try { fs.rmdirSync(lock); } catch { /* This script paused for so long that another took the lock for a forgotten one. */ } }
}

export function nseQueue({ gapMs, marker = path.join(os.tmpdir(), "stockaar-nse-refused"), restMs = REST_MS }: { gapMs: number; marker?: string; restMs?: number }) {
  const began = Date.now();
  let row = 0;
  let stopped = false;
  let held = 0;
  const waiting: (() => void)[] = [];
  /** Waits for this request's turn, holding only a few turns at a time. */
  const turn = async () => {
    if (held >= AHEAD) await new Promise<void>((go) => waiting.push(go)); else held++;
    try { await pause((await claimTurn(`${marker}.next`, gapMs)) - Date.now()); }
    finally { const next = waiting.shift(); if (next) next(); else held--; }
  };
  return {
    get stopped() { return stopped; },
    /** Waits out what is left of the hour after an earlier refusal, whichever script met it. */
    async rested() {
      const left = fs.existsSync(marker) ? fs.statSync(marker).mtimeMs + restMs - Date.now() : 0;
      if (left > 0) { console.log(`NSE refused us recently; starting in ${Math.ceil(left / 60_000)} minutes`); await pause(left); }
    },
    /** Runs `job` in its turn. The job throws NseRefused when NSE turns it away. */
    async run<T>(job: () => Promise<T>): Promise<T> {
      if (stopped) throw new NseRefused("stopped");
      await turn();
      // Another script was refused since we began: stop as well.
      if (fs.existsSync(marker) && fs.statSync(marker).mtimeMs > began) stopped = true;
      if (stopped) throw new NseRefused("stopped");
      try {
        const out = await job();
        row = 0;
        return out;
      } catch (e) {
        if (e instanceof NseRefused && ++row >= IN_A_ROW) { stopped = true; fs.writeFileSync(marker, ""); }
        throw e;
      }
    },
  };
}

/** Text of any NSE address, in its turn, as a visitor who opened `page` first. Null when it does not exist; throws when it was not read. */
export async function nseFetcher(queue: ReturnType<typeof nseQueue>, page: string) {
  const { getNseCookie, NSE_UA } = await import("../lib/shareholding"), { cookieFor } = await import("../lib/nse-site");
  let cookie = (await getNseCookie()) ?? "";
  return (url: string) => queue.run(async (): Promise<string | null> => {
    for (let i = 0; i < 3; i++) {
      const r = await fetch(url, { headers: { "User-Agent": NSE_UA, Accept: "*/*", Referer: page, ...cookieFor(url, cookie) }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
      const text = r?.ok ? await r.text().catch(() => "") : "";
      // A refusal can also arrive as a web page with status 200.
      if (r?.status === 403 || r?.status === 429 || /^\s*<(!doctype )?html/i.test(text)) throw new NseRefused(url);
      if (text) return text;
      if (r?.status === 404) return null;
      if (r?.status === 401) cookie = (await getNseCookie(true)) ?? cookie; // Our visit expired.
      await pause(1_500 * (i + 1));
    }
    throw new NotRead(url);
  });
}
