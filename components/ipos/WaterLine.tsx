"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DotStage } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { still } from "@/components/anim/canvas";
import { gain, middle, nameSpot, tally, water, type Row } from "@/lib/ipo-view";
import type { Board } from "@/lib/ipos";
import { cn } from "@/lib/utils";

type When = "one" | "to";
const WHEN: [When, string][] = [["one", "Day one"], ["to", "Now"]];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const tone = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");
const rupees = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: v < 100 ? 2 : 0 })}`;

/**
 * The last hundred listings over and under the price people paid for them. They land where they
 * stood at the end of their first day, and then rise or sink to where they are now.
 */
export function WaterLine({ boards }: { boards: { id: Board; label: string; /** Oldest first. */ rows: Row[] }[] }) {
  const [board, setBoard] = useState(0), [when, setWhen] = useState<When>("one"), [picked, setPicked] = useState<number | null>(null), [near, setNear] = useState(false), [alive, setAlive] = useState(false);
  const box = useRef<HTMLDivElement>(null), touched = useRef(false), { rows, id } = boards[board], t = tally(rows), n = t.n;

  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.35 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  // Told once by itself: the first day, then today. A tap takes over.
  useEffect(() => {
    if (!near || touched.current) return;
    if (still()) { setWhen("to"); return; }
    const go = setTimeout(() => { if (!touched.current) setWhen("to"); }, 3400);
    return () => clearTimeout(go);
  }, [near]);
  // They bob for a moment after each move, as things on water do, and come to rest.
  useEffect(() => {
    if (!near) return;
    setAlive(true);
    const rest = setTimeout(() => setAlive(false), 5200);
    return () => clearTimeout(rest);
  }, [near, when, board]);

  const show = (w: When) => { touched.current = true; setWhen(w); };
  const place = useCallback((w: number, h: number) => water(rows, when, w, h).looks, [rows, when]);
  const far = (w: When, sign: number) => rows.reduce((a, r, i) => (r[w] * sign > rows[a][w] * sign ? i : a), 0), best = far("to", 1), worst = far("to", -1), one = picked !== null ? rows[picked] : undefined;
  const above = when === "one" ? t.one : t.now, toss = Math.abs(t.slid / n - 0.5) < 0.08;
  return (
    <section aria-label="How the latest listings did" className="card grid gap-x-8 gap-y-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        <div role="group" aria-label="Which companies" className="seg max-w-full [&>button]:min-w-0 max-[379px]:[&>button]:!px-2">{boards.map((b, i) => <button key={b.id} type="button" aria-pressed={i === board} onClick={() => { touched.current = true; setPicked(null); setBoard(i); }}>{b.label}</button>)}</div>
        <h2 className="tell-say mt-4">
          <span className={cn("transition-colors duration-500", when === "to" && "text-text-muted")}>{t.one} of the last {n} rose on day one.</span>{" "}
          <span className={cn("transition-colors duration-500", when === "one" && "text-text-muted")}>{t.now} are above water now.</span>
        </h2>
      </div>
      <div ref={box} className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div role="group" aria-label="When" className="seg">{WHEN.map(([w, label]) => <button key={w} type="button" aria-pressed={when === w} onClick={() => show(w)}>{label}</button>)}</div>
          <p aria-hidden className="flex gap-4 text-sm tabular-nums t-mid"><span><Roll value={above} text={String(above)} className="font-semibold text-accent" /> above</span><span><Roll value={n - above} text={String(n - above)} className="font-semibold text-danger" /> below</span></p>
        </div>
        <DotStage scene={`${id}-${when}`} place={place} from="top" wait={!near} alive={alive} className="mt-3 h-[280px] sm:h-[380px]" onPick={(i, _, tapped) => { if (i !== null || tapped) setPicked(i); }}>
          {({ w, h }) => {
            const p = water(rows, when, w, h), at = picked !== null ? p.looks[picked] : undefined;
            return (
              <span aria-hidden className="pointer-events-none">
                <span className="absolute inset-x-0 -z-0 rounded-b-md border-t-2 border-d1 bg-d1/10" style={{ top: p.line, bottom: 24 }} />
                <span className="absolute right-1.5 on-chart font-medium t-mid" style={{ top: p.line - 19 }}>Price paid</span>
                {p.marks.map((m) => <span key={m.label} className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: m.y }}><span className="absolute right-1.5 -top-[1.1rem] on-chart t-muted">{m.label}</span></span>)}
                {p.months.map((m) => <span key={m.label + m.x} className="absolute bottom-0 on-chart t-muted" style={{ left: m.x }}>{m.label}</span>)}
                {near && [far(when, 1), far(when, -1)].map((i) => { const d = p.looks[i], says = `${rows[i].n.split(" ").slice(0, 2).join(" ")} ${gain(rows[i][when])}`, { way, dy } = nameSpot(p, i, says.length * 6.4 + 4, w); return <span key={`${when}${i}`} className="arrive absolute whitespace-nowrap on-chart font-medium" style={{ top: d.y + dy - 9, animationDelay: "1500ms", ...(way > 0 ? { left: d.x + 10 } : { right: w - d.x + 10 }) }}>{says}</span>; })}
                {at && <span className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-mark transition-[left,top] duration-700" style={{ left: at.x, top: at.y }} />}
              </span>
            );
          }}
        </DotStage>
      </div>
      <div className="min-w-0 self-end">
        <p className="mb-4 max-w-lg text-sm leading-relaxed t-mid sm:text-base">
          The waterline is the price people paid in the IPO. {toss ? "Buying at the end of the first day was close to a coin toss: " : t.slid > n - t.now ? "For anyone who bought at the end of the first day it is worse: " : "For anyone who bought at the end of the first day, "}{t.slid} of {n} are worth less now.
        </p>
        <div role="group" aria-label="Point to one" className="rail">
          {([["Newest", n - 1], ["Best", best], ["Hardest fall", worst]] as const).map(([label, i]) => <button key={label} type="button" className="pill" aria-pressed={picked === i} onClick={() => setPicked(picked === i ? null : i)}>{label}</button>)}
        </div>
        <div aria-live="polite" className="mt-3 min-h-[8.5rem] rounded-md bg-bg-2 p-3.5 sm:min-h-[7.5rem]">
          {one ? (
            <>
              <p className="flex items-baseline justify-between gap-3"><Link href={`/ipos/${one.slug}`} className="-my-2 block min-w-0 truncate py-2 font-semibold underline underline-offset-4">{one.n}</Link><span className="shrink-0 text-xs t-muted">{day(one.on)}</span></p>
              <p className="mt-0.5 text-sm t-mid">{one.says}</p>
              <dl className="mt-2.5 grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-xs t-muted">Paid</dt><dd className="font-medium tabular-nums">{rupees(one.at)}</dd></div>
                <div><dt className="text-xs t-muted">After day one</dt><dd className={cn("font-medium tabular-nums", tone(one.one))}>{gain(one.one)}</dd></div>
                <div><dt className="text-xs t-muted">Now</dt><dd className={cn("font-medium tabular-nums", tone(one.to))}>{gain(one.to)}</dd></div>
              </dl>
            </>
          ) : (
            <>
              <p className="font-semibold">The one in the middle of the {n}</p>
              <p className="mt-0.5 text-sm t-mid">Each dot is one company, the newest on the right. Tap one to see its name and what became of it.</p>
              <dl className="mt-2.5 grid grid-cols-3 gap-2 text-sm">
                {([["After day one", middle(rows.map((r) => r.one))], ["Now", middle(rows.map((r) => r.to))]] as const).map(([label, v]) => <div key={label}><dt className="text-xs t-muted">{label}</dt><dd className={cn("font-medium tabular-nums", tone(v))}>{gain(v)}</dd></div>)}
              </dl>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
