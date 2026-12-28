"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChartLine, Columns3, Download, Rows3, Star } from "lucide-react";
import { LiveDelta, LivePrice } from "@/components/anim/Live";
import { MiniBars } from "@/components/charts/MiniBars";
import { Sparkline } from "@/components/charts/Sparkline";
import { ChartCards } from "@/components/scans/ChartCards";
import { StockLogo } from "@/components/StockLogo";
import { Delta, Growth } from "@/components/ui/StockCells";
import { Strength } from "@/components/ui/Strength";
import { useFitting } from "@/components/you/Touches";
import { useGlide } from "@/lib/hooks/useGlide";
import { tickNow } from "@/lib/live";
import type { Sector } from "@/lib/nse-symbols";
import type { ScanRow } from "@/lib/scans";
import { OUTLOOKS } from "@/lib/outlook-view";
import { STAGES } from "@/lib/screen";
import { toast } from "@/lib/toast";
import { cn, formatCompactINR } from "@/lib/utils";

export type NumKey = "m" | "c" | "p" | "d" | "r1m" | "r3m" | "r6m" | "r1y" | "pe" | "mc" | "vol" | "rsi" | "roe" | "dy" | "st" | "ry" | "ey" | "deb" | "hi" | "sc" | "fs" | "rc" | "cf" | "fy" | "s3" | "p3" | "mf" | "ig" | "pb" | "dl" | "dk";
export type ColumnId = NumKey | "sp" | "qp" | "stage" | "q" | "ol";
type Column = { label: string; help?: string; render: (r: ScanRow) => React.ReactNode; sort?: NumKey; text?: (r: ScanRow) => string | number | null };

const ratio = (v: number | null, suffix = "") => (v === null ? "—" : `${v.toFixed(1)}${suffix}`);
const quarterName = (end: string | null) => (end ? new Date(end).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }) : "—");

const COLUMNS: Record<ColumnId, Column> = {
  sp: { label: "Past year", render: (r) => <Sparkline points={r.sp} /> },
  st: { label: "Strength", help: "1 to 99. How many stocks this one has outrun.", render: (r) => <Strength value={r.st} change={r.sd} /> },
  stage: { label: "Trend", render: (r) => STAGES.find((s) => s.value === r.stage)?.label ?? "—", text: (r) => r.stage },
  m: { label: "Scans passed", render: (r) => r.m },
  c: { label: "Cautions", render: (r) => (r.c ? r.c : "—") },
  p: { label: "Price", render: (r) => <LivePrice symbol={r.s} value={r.p} /> },
  d: { label: "Day", render: (r) => <LiveDelta symbol={r.s} value={r.d} /> },
  r1m: { label: "1 month", render: (r) => <Delta value={r.r1m} /> },
  r3m: { label: "3 months", render: (r) => <Delta value={r.r3m} /> },
  r6m: { label: "6 months", render: (r) => <Delta value={r.r6m} /> },
  r1y: { label: "1 year", render: (r) => <Delta value={r.r1y} /> },
  hi: { label: "Below high", help: "How far the price is under its one-year high", render: (r) => ratio(r.hi, "%") },
  vol: { label: "Volume vs usual", render: (r) => ratio(r.vol, "x") },
  dl: { label: "Delivery", help: "Percent of the day's trading that buyers kept overnight", render: (r) => (r.dl === null ? "—" : `${r.dl}%`) },
  dk: { label: "Kept vs usual", help: "Money taken for delivery against the average of the 20 sessions before", render: (r) => ratio(r.dk, "x") },
  rsi: { label: "RSI", render: (r) => ratio(r.rsi) },
  q: { label: "Quarter", render: (r) => quarterName(r.q), text: (r) => r.q },
  ry: { label: "Sales growth", help: "Latest quarter against the same quarter last year", render: (r) => <Growth value={r.ry} /> },
  ey: { label: "Profit growth", help: "Latest quarter against the same quarter last year", render: (r) => <Growth value={r.ey} /> },
  qp: { label: "Profit, 4 quarters", render: (r) => <MiniBars values={r.qp} label="Net profit over the last four quarters" /> },
  pe: { label: "P/E", render: (r) => ratio(r.pe) },
  roe: { label: "ROE", help: "Return on equity", render: (r) => ratio(r.roe, "%") },
  deb: { label: "Debt/equity", render: (r) => ratio(r.deb, "%") },
  dy: { label: "Dividend yield", render: (r) => ratio(r.dy, "%") },
  sc: { label: "Score", help: "Overall score out of 100", render: (r) => r.sc ?? "—" },
  ol: { label: "Outlook", help: "What management said it expects, from its latest call", render: (r) => OUTLOOKS.find((o) => o.value === r.ol)?.label ?? "—", text: (r) => r.ol },
  rc: { label: "ROCE", help: "Return on capital employed", render: (r) => ratio(r.rc, "%") },
  fs: { label: "Piotroski", help: "Health score, 0 to 9", render: (r) => r.fs ?? "—" },
  cf: { label: "Cash/profit", help: "Cash received as % of reported profit, three years", render: (r) => (r.cf === null ? "—" : `${r.cf}%`) },
  fy: { label: "Cash yield", help: "Free cash flow as % of market value", render: (r) => ratio(r.fy, "%") },
  s3: { label: "Sales, 3 years", help: "Sales growth a year over three years", render: (r) => <Growth value={r.s3} /> },
  p3: { label: "Profit, 3 years", help: "Profit growth a year over three years", render: (r) => <Growth value={r.p3} /> },
  ig: { label: "Growth priced in", help: "Profit growth a year the price assumes, for ten years", render: (r) => ratio(r.ig, "%") },
  pb: { label: "Promoters", help: "Percent of the company promoters bought on the exchange in six months, less what they sold", render: (r) => (r.pb === null ? "—" : `${r.pb > 0 ? "+" : r.pb < 0 ? "−" : ""}${Math.abs(r.pb).toFixed(2)}%`) },
  mf: { label: "Magic place", help: "Place in the Magic Formula ranking", render: (r) => r.mf ?? "—" },
  mc: { label: "Market cap", render: (r) => (r.mc === null ? "—" : formatCompactINR(r.mc)) },
};
const ALL_COLUMNS = Object.keys(COLUMNS) as ColumnId[];
const SORTABLE = new Set<ColumnId>(["m", "c", "p", "d", "r1m", "r3m", "r6m", "r1y", "pe", "mc", "vol", "rsi", "roe", "dy", "st", "ry", "ey", "deb", "hi", "sc", "fs", "rc", "cf", "fy", "s3", "p3", "mf", "ig", "pb"]);

const CAPS = [
  { id: "all", label: "Any size", test: () => true },
  { id: "large", label: "Large (₹50,000 Cr+)", test: (mc: number) => mc >= 50_000e7 },
  { id: "mid", label: "Mid (₹10,000 to 50,000 Cr)", test: (mc: number) => mc >= 10_000e7 && mc < 50_000e7 },
  { id: "small", label: "Small (under ₹10,000 Cr)", test: (mc: number) => mc > 0 && mc < 10_000e7 },
];

/** What a row is sorted by. Price and day follow the live figures on screen at that moment; rows never move on their own. */
const figure = (r: ScanRow, key: NumKey) => (key === "p" ? tickNow(r.s)?.[0] ?? r.p : key === "d" ? tickNow(r.s)?.[1] ?? r.d : r[key]);

/** A screenful first, then more on request. */
const FIRST = 12, STEP = 38;
/** Table or charts, remembered on this device for every list. */
const VIEW_KEY = "stockaar:list-view";
const control = "h-9 rounded-md border border-border bg-card px-2.5 text-sm outline-none focus:border-brand";

export function ScanTable({
  rows,
  columns,
  sortBy,
  ascending = false,
  filename,
  filters = true,
  toolbar = true,
  fresh,
  empty = "No stocks pass this scan right now. Try another scan, or come back after the next session.",
}: {
  rows: ScanRow[];
  columns: ColumnId[];
  sortBy: NumKey;
  ascending?: boolean;
  filename: string;
  /** Sector and size pickers. Off where the page already has its own. */
  filters?: boolean;
  /** Off for short lists, where filtering and columns would only add clutter. */
  toolbar?: boolean;
  /** Symbols that joined this list in the past week. */
  fresh?: string[];
  empty?: string;
}) {
  const [sort, setSort] = useState<{ key: NumKey; asc: boolean }>({ key: sortBy, asc: ascending });
  const [shownCols, setShownCols] = useState<ColumnId[]>(columns);
  const [q, setQ] = useState("");
  const [onlyNew, setOnlyNew] = useState(false);
  const isNew = useMemo(() => new Set(fresh), [fresh]);
  const all = useMemo(() => rows.map((r) => r.s), [rows]), fitting = useFitting(all), [onlyFits, setOnlyFits] = useState(false), narrowed = onlyFits && fitting.size > 0;
  const [sector, setSector] = useState("all");
  const [cap, setCap] = useState("all");
  const [limit, setLimit] = useState(FIRST);
  const [charts, setCharts] = useState(false);
  useEffect(() => { try { if (toolbar && localStorage.getItem(VIEW_KEY) === "charts") setCharts(true); } catch { /* storage may be blocked */ } }, [toolbar]);
  function look(on: boolean) { setCharts(on); try { localStorage.setItem(VIEW_KEY, on ? "charts" : "table"); } catch { /* the choice lasts until the page is left */ } }

  // Column choices are remembered per kind of table, on this device only.
  const storageKey = `stockaar:columns:${columns.join(",")}`;
  useEffect(() => {
    try {
      const saved = (JSON.parse(localStorage.getItem(storageKey) ?? "null") as string[] | null)?.filter((c): c is ColumnId => c in COLUMNS);
      if (saved?.length) setShownCols(saved);
    } catch { /* an unreadable preference is ignored */ }
  }, [storageKey]);
  function toggle(id: ColumnId) {
    const next = shownCols.includes(id) ? shownCols.filter((c) => c !== id) : ALL_COLUMNS.filter((c) => c === id || shownCols.includes(c));
    if (!next.length) return;
    setShownCols(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  }

  const sectors = useMemo(() => [...new Set(rows.map((r) => r.sec))].sort(), [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const inCap = CAPS.find((c) => c.id === cap)!.test;
    return rows
      .filter((r) => (!onlyNew || isNew.has(r.s)) && (!narrowed || fitting.has(r.s)))
      .filter((r) =>
        (sector === "all" || r.sec === sector) &&
        inCap(r.mc ?? 0) &&
        (!needle || r.s.toLowerCase().includes(needle) || r.n.toLowerCase().includes(needle)))
      .sort((a, b) => {
        const [x, y] = [figure(a, sort.key), figure(b, sort.key)];
        if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0);
        return sort.asc ? x - y : y - x;
      });
  }, [rows, q, sector, cap, sort, onlyNew, isNew, narrowed, fitting]);

  const onShow = shown.slice(0, limit), list = useGlide<HTMLTableSectionElement>(onShow.map((r) => r.s).join());

  // Beside each chart: what the list is sorted by, then the first figure it was chosen for.
  const onCards = [...new Set<ColumnId>([sort.key, ...columns])].filter((c) => !["sp", "p", "d", "r1y", "mc"].includes(c) || (c === sort.key && c === "mc")).slice(0, 2);
  const sorts = ALL_COLUMNS.filter((c): c is NumKey => SORTABLE.has(c) && (shownCols.includes(c) || c === sort.key));

  function download() {
    const cell = (v: string | number | null) => (v === null ? "" : typeof v === "number" ? String(+v.toFixed(2)) : `"${v.replace(/"/g, '""')}"`);
    const cols = shownCols.filter((c) => c !== "sp" && c !== "qp");
    const value = (r: ScanRow, c: ColumnId) => COLUMNS[c].text?.(r) ?? (r[c as NumKey] as number | null);
    const lines = [
      ["Symbol", "Company", "Sector", ...cols.map((c) => COLUMNS[c].label)].map(cell).join(","),
      ...shown.map((r) => [r.s, r.n, r.sec, ...cols.map((c) => value(r, c))].map(cell).join(",")),
    ];
    // The BOM makes Excel read ₹ and other non-ASCII characters correctly.
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `${filename}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div>
      {toolbar && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name" aria-label="Filter by name" className={cn(control, "w-full sm:w-52")} />
          {filters && (
            <>
              <select value={sector} onChange={(e) => setSector(e.target.value)} aria-label="Sector" className={control}>
                <option value="all">All sectors</option>
                {sectors.map((s) => <option key={s}>{s}</option>)}
              </select>
              <select value={cap} onChange={(e) => setCap(e.target.value)} aria-label="Company size" className={cn(control, "max-w-[150px] sm:max-w-none")}>
                {CAPS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </>
          )}
          {isNew.size > 0 && <button type="button" aria-pressed={onlyNew} onClick={() => setOnlyNew((v) => !v)} className={cn("h-9 rounded-md border px-3 text-sm", onlyNew ? "border-brand bg-brand text-brand-fg" : "border-border hover:bg-bg-2")}>New this week ({isNew.size})</button>}
          {fitting.size > 0 && fitting.size < rows.length && <button type="button" aria-pressed={narrowed} title="They have nearly everything you look for. See Made for you." onClick={() => setOnlyFits((v) => !v)} className={cn("sheet-in inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm", narrowed ? "border-brand bg-brand text-brand-fg" : "border-border hover:bg-bg-2")}><span aria-hidden className="h-2 w-2 rounded-full bg-mark" />Your kind ({fitting.size})</button>}
          <span className="text-sm t-muted">{shown.length} {shown.length === 1 ? "stock" : "stocks"}</span>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {charts && (
              <span className="flex">
                <select value={sort.key} onChange={(e) => setSort({ key: e.target.value as NumKey, asc: false })} aria-label="Sort by" className={cn(control, "max-w-[7.5rem] rounded-r-none sm:max-w-[9.5rem]")}>
                  {sorts.map((c) => <option key={c} value={c}>{COLUMNS[c].label}</option>)}
                </select>
                <button type="button" onClick={() => setSort((s) => ({ ...s, asc: !s.asc }))} aria-label={sort.asc ? "Lowest first. Tap for highest first" : "Highest first. Tap for lowest first"} className="grid h-9 w-9 place-items-center rounded-r-md border border-l-0 border-border bg-card hover:bg-bg-2">{sort.asc ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}</button>
              </span>
            )}
            <div className="seg" role="group" aria-label="Show as">
              <button type="button" aria-pressed={!charts} aria-label="Table" onClick={() => look(false)}><Rows3 aria-hidden className="h-4 w-4" /><span className={cn(charts && "max-sm:hidden")}>Table</span></button>
              <button type="button" aria-pressed={charts} aria-label="Charts" onClick={() => look(true)}><ChartLine aria-hidden className="h-4 w-4" /><span className={cn(charts && "max-sm:hidden")}>Charts</span></button>
            </div>
            <details className={cn("group relative", charts && "hidden")}>
              <summary className="btn-ghost cursor-pointer list-none"><Columns3 className="h-4 w-4" /> Columns</summary>
              <fieldset className="absolute right-0 z-20 mt-1 grid w-[min(22rem,90vw)] grid-cols-2 gap-x-3 card bg-card p-3 shadow-e4">
                <legend className="sr-only">Choose columns</legend>
                {ALL_COLUMNS.map((c) => (
                  <label key={c} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                    <input type="checkbox" checked={shownCols.includes(c)} onChange={() => toggle(c)} />
                    {COLUMNS[c].label}
                  </label>
                ))}
              </fieldset>
            </details>
            <button type="button" onClick={download} disabled={!shown.length} aria-label="Download as CSV" className="btn-ghost disabled:opacity-50">
              <Download className="h-4 w-4" /> <span className={cn(charts && "max-sm:hidden")}>CSV</span>
            </button>
          </div>
        </div>
      )}
      {charts && shown.length > 0 ? <ChartCards rows={onShow} isNew={isNew} facts={onCards.map((c) => ({ label: COLUMNS[c].label, show: COLUMNS[c].render }))} star={(symbol) => <WatchButton symbol={symbol} />} /> : <div className="overflow-x-auto card">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10">Company</th>
              {shownCols.map((id) => {
                const c = COLUMNS[id];
                if (!SORTABLE.has(id)) return <th key={id} scope="col" title={c.help}>{c.label}</th>;
                const key = id as NumKey;
                const on = sort.key === key;
                return (
                  <th key={id} scope="col" title={c.help} aria-sort={on ? (sort.asc ? "ascending" : "descending") : "none"}>
                    <button
                      type="button"
                      onClick={() => setSort({ key, asc: on ? !sort.asc : false })}
                      className={cn("inline-flex items-center gap-1 hover:text-fg", on && "font-semibold text-fg")}
                    >
                      {on && (sort.asc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                      {c.label}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody ref={list}>
            {onShow.map((r) => (
              <tr key={r.s} data-k={r.s}>
                <td className="sticky left-0 z-[1] bg-card">
                  <div className="flex items-center gap-1">
                    <WatchButton symbol={r.s} />
                    <Link prefetch={false} href={`/stock/${r.s}`} className="flex w-40 items-center gap-2.5 hover:underline sm:w-60">
                      <StockLogo symbol={r.s} sector={r.sec as Sector} size="xs" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{r.n}{isNew.has(r.s) && <span className="ml-1.5 rounded bg-bg-2 px-1 text-xs font-normal">New</span>}</span>
                        <span className="block truncate t-caption">{r.s} · {r.sec}</span>
                      </span>
                    </Link>
                  </div>
                </td>
                {shownCols.map((c) => <td key={c}>{COLUMNS[c].render(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="p-6 text-sm t-muted">{rows.length ? "No stocks match these filters." : empty}</p>}
      </div>}
      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + STEP)} className="btn-ghost mt-3">
          Show more ({shown.length - limit} left)
        </button>
      )}
    </div>
  );
}

function WatchButton({ symbol }: { symbol: string }) {
  const [state, setState] = useState<"idle" | "busy" | "added">("idle");
  async function add() {
    if (state !== "idle") return;
    setState("busy");
    try {
      const res = await fetch("/api/watchlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symbol, exchange: "NSE" }) });
      if (res.status === 401) {
        window.location.href = `/auth/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        return;
      }
      if (res.ok || res.status === 409) {
        setState("added");
        toast.success(`${symbol} is on your watchlist`);
        return;
      }
      toast.danger("Could not add", (await res.json().catch(() => ({}))).error ?? "Try again");
    } catch {
      toast.danger("Could not add", "Check your connection and try again");
    }
    setState("idle");
  }
  return (
    <button type="button" onClick={add} disabled={state === "busy"} aria-label={state === "added" ? `${symbol} is on your watchlist` : `Add ${symbol} to your watchlist`} className="rounded p-1 t-muted hover:bg-bg-2 hover:text-fg">
      <Star className={cn("h-3.5 w-3.5", state === "added" && "fill-mark text-mark")} />
    </button>
  );
}
