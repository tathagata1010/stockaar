// Wakes the Marketing workflow on GitHub at the posting times. GitHub's own timer starts hours
// late or not at all; Vercel's is on the minute. This only rings the bell: what is due, what
// already went out and what to try again is decided there (scripts/marketing/due.mjs).
const QUARTER = 15;

/** India time. The first of each group is when we want the post out, the rest catch what was not ready or failed. */
export const BELLS = [
  "07:45", "08:30", // the morning wrap
  "10:00", "10:45", // the week, what is new, the scans' record
  "13:00", "14:00", // a feature of the site
  "16:30", "17:00", "18:00", // the day's news, then the evening pictures
  "19:30", "20:15", "21:15", // what is talked about
];

/** The bell this moment belongs to, or null. A call that comes a few minutes late still counts. */
export function bellAt(now: number): string | null {
  const quarter = Math.floor(new Date(now + 5.5 * 3_600_000).getTime() / (QUARTER * 60_000)) * QUARTER * 60_000;
  const time = new Date(quarter).toISOString().slice(11, 16);
  return BELLS.includes(time) ? time : null;
}

export type Rung = { ok: true } | { ok: false; why: string };

/** Asks GitHub to post whatever is due. Asking twice does no harm: the second run finds nothing left to do. */
export async function ring(repo: string, key: string, wait = 3_000): Promise<Rung> {
  let why = "";
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, wait));
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/marketing.yml/dispatches`, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(12_000),
        headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "bazaardots" },
        body: JSON.stringify({ ref: "main", inputs: { slot: "due", post: "true" } }),
      });
      if (res.ok) return { ok: true };
      why = `GitHub answered ${res.status}`;
      // A refused key stays refused.
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      why = `GitHub did not answer (${(e as Error).name})`;
    }
  }
  return { ok: false, why };
}
