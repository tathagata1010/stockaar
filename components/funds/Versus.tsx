"use client";

// Up to four funds side by side. One dot is the same amount of money in every column.
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { DotStage } from "@/components/anim/DotStage";
import { FundSearch } from "@/components/funds/FundSearch";
import { HundredBars } from "@/components/ui/HundredBars";
import { useFollowed, useFunds } from "@/components/funds/store";
import { money, rupees } from "@/lib/calc/say";
import { asColumns } from "@/lib/dots";
import type { Span } from "@/lib/funds/view";
import { cn } from "@/lib/utils";

export type Side = { id: string; name: string; sip: Partial<Record<Span, { put: number; worth: number }>> };
const go = (ids: string[]) => `/funds/compare${ids.length ? `?f=${ids.join(",")}` : ""}`;

export function PickFunds({ ids, names }: { ids: string[]; names: string[] }) {
  const router = useRouter(), followed = useFollowed()?.filter((id) => !ids.includes(id)).slice(0, 5) ?? [], all = useFunds(followed.length > 0 && ids.length < 4);
  return (
    <div className="card p-4">
      {ids.length > 0 && <ul className="mb-3 flex flex-wrap gap-2">{ids.map((id, i) => <li key={id} className="flex min-h-10 items-center gap-1 rounded-md border border-border pl-3 text-sm"><span className="font-medium">{names[i]}</span><button type="button" aria-label={`Take out ${names[i]}`} onClick={() => router.replace(go(ids.filter((x) => x !== id)), { scroll: false })} className="grid h-10 w-10 place-items-center t-muted hover:text-fg"><X className="h-4 w-4" /></button></li>)}</ul>}
      {ids.length < 4 ? <FundSearch placeholder={ids.length ? "Add another fund" : "Which fund first?"} skip={ids} onPick={(id) => router.replace(go([...ids, id]), { scroll: false })} /> : <p className="text-sm t-muted">Four at most. Take one out to add another.</p>}
      {all && followed.length > 0 && ids.length < 4 && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-sm t-muted">You follow</span>{followed.flatMap((id) => { const f = all.funds.find((x) => x.id === id); return f ? [<button key={id} type="button" className="pill" onClick={() => router.replace(go([...ids, id]), { scroll: false })}>{f.n}</button>] : []; })}</div>}
    </div>
  );
}

export function Versus({ sides }: { sides: Side[] }) {
  const spans = ([10, 5, 3, 1] as Span[]).filter((s) => sides.every((x) => x.sip[s])), [span, setSpan] = useState<Span>(spans.includes(5) ? 5 : spans[0]);
  const rows = useMemo(() => sides.map((s) => ({ ...s, put: (s.sip[span]?.put ?? 0) * 10_000, worth: (s.sip[span]?.worth ?? 0) * 10_000 })), [sides, span]), most = Math.max(...rows.map((r) => r.worth), 1), least = Math.min(...rows.map((r) => r.worth));
  // The tallest column is about sixty dots, and a dot is a round amount.
  const each = useMemo(() => { const raw = most / 60, p = 10 ** Math.floor(Math.log10(raw)); return ([1, 2, 5, 10].find((m) => m * p >= raw) ?? 10) * p; }, [most]), counts = rows.map((r) => Math.round(r.worth / each)), puts = rows.map((r) => Math.round(r.put / each));
  const build = useCallback((w: number, h: number) => { const made = asColumns(counts, w, h, { inks: () => "d2", top: 30, foot: 44, most: 12, fill: 0.5 }); let n = 0; counts.forEach((c, k) => { for (let i = 0; i < c; i++, n++) if (i < puts[k]) made.looks[n] = { ...made.looks[n], c: "d1" }; }); return made; }, [counts.join(), puts.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!spans.length) return <p className="card p-5 text-sm t-mid">At least one of these is under a year old, so there is no stretch they have all been through.</p>;
  const ahead = rows.find((r) => r.worth === most)!;
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="t-h3">₹10,000 a month in each</h2><div role="group" aria-label="Over" className="flex gap-1.5">{[...spans].reverse().map((s) => <button key={s} type="button" className="pill !min-h-9" aria-pressed={s === span} onClick={() => setSpan(s)}>{s === 1 ? "1 year" : `${s} years`}</button>)}</div></div>
      <p aria-live="polite" className="mt-2 max-w-3xl text-lg leading-relaxed">{sides.length > 1 ? (most - least < rows[0].put * 0.01 ? `Over ${span === 1 ? "a year" : `${span} years`} they came out almost level, at about ${money(most)}.` : `${ahead.name} came out ahead over ${span === 1 ? "a year" : `${span} years`}, by ${money(most - least)}${sides.length > 2 ? " over the last of them" : ""}.`) : `${rupees(rows[0].put)} became ${rupees(rows[0].worth)}.`}</p>
      <DotStage scene={`${span}${sides.map((s) => s.id).join()}`} place={(w, h) => build(w, h).looks} from="top" pace="rain" className="mt-1 h-[260px] sm:h-[290px]">{({ w, h }) => <span aria-hidden>{build(w, h).columns.map((c, k) => <span key={rows[k].id}><span className="arrive absolute text-center text-sm font-semibold tabular-nums" style={{ left: c.x - 50, width: 100, top: c.top - 26, animationDelay: "900ms" }}>{money(rows[k].worth)}</span><span className="absolute line-clamp-2 text-center text-xs leading-tight t-mid" style={{ left: c.x - c.wide / 2 + 4, width: c.wide - 8, top: h - 36 }}>{rows[k].name}</span></span>)}</span>}</DotStage>
      <p className={cn("mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 t-caption")}><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-d1" />Put in</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-d2" />Earned</span><span>One dot is {money(each)}. Real month-end prices, before tax. The past does not say what comes next.</span></p>
    </section>
  );
}

export const Pairs = ({ list }: { list: { a: string; b: string; ids: [string, string]; why: string; /** What ₹100 became in each. */ now: (number | null)[] }[] }) => <ul className="grid gap-2.5 sm:grid-cols-2">{list.map((p) => <li key={p.ids.join()}><Link href={go(p.ids)} className="card block h-full px-4 py-3"><span className="mb-2.5 block text-sm t-mid">{p.why}</span><HundredBars stacked rows={[{ name: p.a, now: p.now[0] }, { name: p.b, now: p.now[1] }]} /></Link></li>)}</ul>;
