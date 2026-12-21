"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SymbolPicker } from "@/components/SymbolPicker";
import { Delta } from "@/components/ui/StockCells";
import { CHART_COLORS } from "@/lib/chart-theme";
import { simulate, type Mode, type PricePoint } from "@/lib/returns";
import { rupees as inr } from "@/components/calculators/parts";
import { cn } from "@/lib/utils";

const NIFTY = "Nifty 50";
const COLORS = [CHART_COLORS.muted, CHART_COLORS.brand, CHART_COLORS.brand2, CHART_COLORS.warning, "#5b9aa0"];
const YEARS = [1, 3, 5];
const MAX = 4;

type Loaded = PricePoint[] | "loading" | "error";

const urlFor = (s: string) =>
  s === NIFTY ? "/api/indices/nifty-50/history?range=5y" : `/api/stocks/${encodeURIComponent(s)}/history?range=5y`;
const month = (t: number) => new Date(t).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export function ReturnsTool({ initial }: { initial: string[] }) {
  const [symbols, setSymbols] = useState(initial.slice(0, MAX));
  const [mode, setMode] = useState<Mode>("lumpsum");
  const [amount, setAmount] = useState("10000");
  const [years, setYears] = useState(3);
  const [data, setData] = useState<Record<string, Loaded>>({});

  const all = useMemo(() => [NIFTY, ...symbols], [symbols]);

  useEffect(() => {
    for (const s of all) {
      if (data[s] !== undefined) continue;
      setData((d) => ({ ...d, [s]: "loading" }));
      fetch(urlFor(s))
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j) => setData((d) => ({ ...d, [s]: j.data?.points?.length ? j.data.points : "error" })))
        .catch(() => setData((d) => ({ ...d, [s]: "error" })));
    }
  }, [all, data]);

  useEffect(() => {
    const qs = symbols.length ? `?s=${symbols.map(encodeURIComponent).join(",")}` : "";
    window.history.replaceState(null, "", window.location.pathname + qs);
  }, [symbols]);

  const rupees = Number(amount);
  const { start, outcomes, chart, shortened } = useMemo(() => {
    const ready = all.flatMap((s) => (Array.isArray(data[s]) ? [[s, data[s] as PricePoint[]] as const] : []));
    const wanted = Date.now() - years * 365.25 * 24 * 3600 * 1000;
    // Everyone starts on the same day, or a newer listing would look better or worse by accident.
    const begin = Math.max(wanted, ...ready.map(([, p]) => p[0].t));
    const limiting = ready.find(([, p]) => p[0].t === begin)?.[0];
    const results = ready.flatMap(([s, p]) => {
      const o = simulate(p, mode, rupees, begin);
      return o ? [{ s, o }] : [];
    });
    const base = results[0]?.o.path ?? [];
    const cursors = results.map(() => 0);
    const points = base.map(({ t }) => {
      const point: Record<string, number> = { t };
      results.forEach(({ s, o }, i) => {
        while (cursors[i] + 1 < o.path.length && o.path[cursors[i] + 1].t <= t + 12 * 3600 * 1000) cursors[i]++;
        point[s] = o.path[cursors[i]].v;
      });
      return point;
    });
    return { start: begin, outcomes: results, chart: points, shortened: begin - wanted > 45 * 24 * 3600 * 1000 ? limiting : null };
  }, [all, data, mode, rupees, years]);

  const failed = all.filter((s) => data[s] === "error");
  const loading = all.some((s) => data[s] === undefined || data[s] === "loading");

  const tab = (on: boolean) => cn("h-9 px-3 text-sm", on ? "bg-brand font-medium text-brand-fg" : "hover:bg-bg-2");

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
        <div role="group" aria-label="How you invest" className="flex overflow-hidden rounded-md border border-border">
          <button type="button" aria-pressed={mode === "lumpsum"} onClick={() => setMode("lumpsum")} className={tab(mode === "lumpsum")}>One time</button>
          <button type="button" aria-pressed={mode === "sip"} onClick={() => setMode("sip")} className={tab(mode === "sip")}>Every month</button>
        </div>
        <label className="text-sm">
          <span className="mb-1 block t-label">{mode === "sip" ? "Amount a month (₹)" : "Amount (₹)"}</span>
          <input type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-9 w-36 rounded-md border border-border bg-card px-2.5 tabular-nums outline-none focus:border-brand" />
        </label>
        <div role="group" aria-label="Period" className="flex overflow-hidden rounded-md border border-border">
          {YEARS.map((y) => (
            <button key={y} type="button" aria-pressed={years === y} onClick={() => setYears(y)} className={tab(years === y)}>
              {y} {y === 1 ? "year" : "years"}
            </button>
          ))}
        </div>
        {symbols.length < MAX && (
          <div className="w-full sm:w-64">
            <SymbolPicker size="sm" placeholder="Add a stock" onSelect={(e) => setSymbols((p) => (p.includes(e.symbol) ? p : [...p, e.symbol]))} />
          </div>
        )}
      </div>

      {!(rupees > 0) && <p className="mt-4 text-sm text-danger">Enter an amount above zero.</p>}
      {failed.length > 0 && <p className="mt-4 text-sm text-danger">No price history for {failed.join(", ")}. Remove it or try again later.</p>}
      {shortened && <p className="mt-4 text-sm t-mid">{shortened} has a shorter price history, so everything here starts in {month(start)}.</p>}

      <div className="mt-6 h-72 sm:h-80">
        {chart.length > 1 ? (
          <ResponsiveContainer>
            <LineChart data={chart} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
              <CartesianGrid vertical={false} stroke={CHART_COLORS.border} />
              <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={month} minTickGap={60} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: CHART_COLORS.axis }} />
              <YAxis orientation="right" width={72} domain={["auto", "auto"]} tickFormatter={(v) => inr(v)} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: CHART_COLORS.axis }} />
              <Tooltip
                labelFormatter={(t) => month(Number(t))}
                formatter={(v: number, name) => [inr(v), name]}
                contentStyle={{ background: CHART_COLORS.card, border: `1px solid ${CHART_COLORS.border}`, borderRadius: 6, fontSize: 13 }}
              />
              {outcomes.map(({ s }) => (
                <Line key={s} dataKey={s} dot={false} strokeWidth={2} stroke={COLORS[all.indexOf(s)]} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className={cn("h-full rounded-lg", loading && "shimmer")} />
        )}
      </div>

      <div className="mt-6 overflow-x-auto rounded-lg border border-border">
        <table className="data-table">
          <thead>
            <tr><th scope="col">Invested in</th><th scope="col">You put in</th><th scope="col">Worth now</th><th scope="col">Gain</th><th scope="col">A year</th><th scope="col">Worst fall on the way</th></tr>
          </thead>
          <tbody>
            {all.filter((s) => data[s] === undefined || data[s] === "loading").map((s) => (
              <tr key={s}><td className="t-muted">{s}</td><td colSpan={5} className="t-muted">Loading prices…</td></tr>
            ))}
            {outcomes.map(({ s, o }) => (
              <tr key={s}>
                <td>
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-0.5 w-4" style={{ background: COLORS[all.indexOf(s)] }} />
                    <span className="font-medium">{s}</span>
                    {s !== NIFTY && (
                      <button type="button" aria-label={`Remove ${s}`} onClick={() => setSymbols((p) => p.filter((x) => x !== s))} className="rounded p-1 t-muted hover:bg-bg-2 hover:text-fg">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                </td>
                <td>{inr(o.invested)}</td>
                <td className="font-medium">{inr(o.value)}</td>
                <td><Delta value={(o.value / o.invested - 1) * 100} /></td>
                <td><Delta value={o.annualised} /></td>
                <td>{o.worstFall.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
