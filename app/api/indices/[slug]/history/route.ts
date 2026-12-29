import { NextResponse } from "next/server";
import { isMarketOpen } from "@/lib/constants";
import { fileSlug } from "@/lib/index-links";
import { findIndexBySlug, getIndex } from "@/lib/market";
import { getIndexFile } from "@/lib/market-days";

const RANGE_MAP: Record<string, { range: string; interval: string }> = {
  "1d":  { range: "1d",  interval: "5m"  },
  "5d":  { range: "5d",  interval: "15m" },
  "1mo": { range: "1mo", interval: "1d"  },
  "3mo": { range: "3mo", interval: "1d"  },
  "6mo": { range: "6mo", interval: "1d"  },
  "1y":  { range: "1y",  interval: "1d"  },
  "5y":  { range: "5y",  interval: "1wk" },
};

/** Sessions in each range, plus the close it starts from. The last one counts weeks. */
const SESSIONS: Record<string, number> = { "1mo": 22, "3mo": 64, "6mo": 127, "1y": 253, "5y": 261 };
/** The market is open on a day the file does not hold yet. */
const isTradingNow = (last: string) => isMarketOpen() && new Date(Date.now() + 19_800_000).toISOString().slice(0, 10) > last;

export const revalidate = 60;

export async function GET(request: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const idx = findIndexBySlug(params.slug), file = await getIndexFile(), row = file.rows[fileSlug(params.slug)];
  if (!idx && !row) return NextResponse.json({ error: "Unknown index" }, { status: 404 });

  const { searchParams } = new URL(request.url);
  const rangeKey = searchParams.get("range") ?? "1mo";
  const cfg = RANGE_MAP[rangeKey] ?? RANGE_MAP["1mo"];

  // From a month up, NSE's own closing figures: Yahoo leaves days out. The latest level is added while the market is open.
  if (row && SESSIONS[rangeKey]) {
    const weekly = rangeKey === "5y", days = weekly ? file.weeks : file.days, closes = weekly ? row.w : row.d;
    const points = days.flatMap((d, i) => (closes[i] ? [{ t: Date.parse(`${d}T10:00:00Z`), p: closes[i]! }] : [])).slice(-SESSIONS[rangeKey]);
    const q = idx ? await getIndex(idx.name, idx.yahooSymbol).catch(() => null) : null;
    if (q?.lastPrice && points.length && isTradingNow(file.days.at(-1)!)) points.push({ t: Date.now(), p: q.lastPrice });
    return NextResponse.json({ data: { range: rangeKey, points, previousClose: null } });
  }
  if (!idx) return NextResponse.json({ error: "Only daily closes are kept for this index" }, { status: 404 });

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(idx.yahooSymbol)}?interval=${cfg.interval}&range=${cfg.range}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; StocksbrewBot/1.0)",
        Accept: "application/json",
      },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return NextResponse.json({ error: `Yahoo ${res.status}` }, { status: 502 });
    const data = await res.json();
    const r = data.chart?.result?.[0];
    if (!r) return NextResponse.json({ error: "No data" }, { status: 404 });

    const ts: number[] = r.timestamp ?? [];
    const close: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
    const meta = r.meta;

    const points = ts
      .map((t, i) => ({ t: t * 1000, p: close[i] }))
      .filter((p): p is { t: number; p: number } => typeof p.p === "number");
    // The last point is the source's quote of the moment, which can lack the closing trades (see closingLevel).
    const quote = await getIndex(idx.name, idx.yahooSymbol).catch(() => null);
    if (quote?.closed && !isMarketOpen() && points.length) points[points.length - 1].p = quote.lastPrice;

    return NextResponse.json({
      data: {
        range: rangeKey,
        points,
        // For one day the line to beat is yesterday's close, which only the quote states reliably.
        previousClose: rangeKey === "1d" ? quote?.previousClose ?? null : meta?.chartPreviousClose ?? null,
      },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
