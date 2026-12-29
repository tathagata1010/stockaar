// What the sky at the top of the dashboard is drawn from: the Nifty's own day, and the biggest moves in it.
import { getAnnouncements } from "./announcements";
import { isMarketOpen } from "./constants";
import { membersOf } from "./index-members";
import { getIndex } from "./market";
import { SYMBOL_META_BY_SYMBOL } from "./nse-symbols";
import { getPulse } from "./pulse";
import { getScanData } from "./scan-data";
import { briefName, indianDate, kitesOf, lineOf, newsOf, peersOf, type DayLine, type Kite } from "./sky";
import { soon } from "./utils";

export type SkyData = { /** When this was read, and whether the market was open then. */ at: number; open: boolean; line: DayLine | null; /** The Nifty now, and its move in percent. */ level: number | null; move: number | null; up: number; down: number; kites: Kite[] };

/** A slow source leaves its part of the picture out. It never holds the page up. */
const WAIT_MS = 4_000;

/** The index every five minutes on the last day it traded. */
async function getPoints(): Promise<{ t: number; p: number }[] | null> {
  // Prices run late, so the last of the day arrive after the close. Later than that, nothing is new until morning.
  const moving = isMarketOpen() || isMarketOpen(new Date(Date.now() - 40 * 60_000));
  const res = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?interval=5m&range=1d", { headers: { "User-Agent": "Mozilla/5.0 (compatible; StocksbrewBot/1.0)", Accept: "application/json" }, next: { revalidate: moving ? 60 : 1800 }, signal: AbortSignal.timeout(6_000) });
  if (!res.ok) return null;
  const r = (await res.json())?.chart?.result?.[0], close: (number | null)[] = r?.indicators?.quote?.[0]?.close ?? [];
  return ((r?.timestamp ?? []) as number[]).flatMap((t, i) => (typeof close[i] === "number" ? [{ t: t * 1000, p: Math.round(close[i]! * 100) / 100 }] : []));
}

export async function getSky(): Promise<SkyData> {
  // The day's own figures are already at hand. Only while prices are moving are newer ones worth waiting for.
  const open = isMarketOpen(), [index, points, pulse, data, news] = await Promise.all([
    soon(getIndex("Nifty 50", "^NSEI").catch(() => null), WAIT_MS), soon(getPoints().catch(() => null), WAIT_MS), open ? soon(getPulse().catch(() => null), WAIT_MS) : null, getScanData().catch(() => null), soon(getAnnouncements().catch(() => null), WAIT_MS),
  ]);
  const line = index && points ? lineOf(points, index.previousClose) : null, rows = data?.results.rows ?? {};
  const moves: Record<string, number | null> = pulse ? Object.fromEntries(Object.entries(pulse.stocks).map(([s, t]) => [s, t[1]])) : Object.fromEntries(Object.entries(rows).map(([s, r]) => [s, r.d]));
  const all = Object.values(moves), read = data && indianDate(data.snap.asOf), day = line?.day ?? read ?? indianDate(Date.now()), round = (v: number) => Math.round(v * 100) / 100;
  const kites = kitesOf(membersOf("nifty-50").flatMap((s) => { const m = moves[s]; return m == null ? [] : [{ s, n: briefName(s, SYMBOL_META_BY_SYMBOL[s]?.name ?? s), m: round(m) }]; }), 3, 2);
  return {
    at: Date.now(), open, line, level: index?.lastPrice ?? null, move: index?.changePct ?? null,
    up: all.filter((m) => (m ?? 0) > 0).length, down: all.filter((m) => (m ?? 0) < 0).length,
    kites: kites.map((k): Kite => {
      const r = rows[k.s], tech = data?.snap.rows[k.s], others = r ? Object.values(rows).flatMap((x) => { const m = moves[x.s]; return x.sec === r.sec && x.s !== k.s && m != null && Math.abs(m) <= 25 ? [m] : []; }) : [];
      return {
        ...k, news: newsOf(news?.items ?? [], k.s, day),
        ...(r && others.length >= 5 && peersOf(r.sec) && { peers: peersOf(r.sec), pm: round(others.reduce((a, b) => a + b, 0) / others.length) }),
        // Trading is counted per day, so it only belongs beside the move when it is from the same one.
        ...(tech?.volRatio && !open && read === day && { v: round(tech.volRatio) }),
        ...(tech && { hi: tech.gapFromHigh ?? undefined, lo: tech.gapFromLow ?? undefined }),
      };
    }),
  };
}
