"use client";

import { Plus } from "lucide-react";
import { change } from "@/components/you/store";
import type { Taste } from "@/components/you/useTaste";
import { placeOf, type Facts, type Lean } from "@/lib/taste";
import { cn } from "@/lib/utils";

const usual = (base: number) => (base < 0.25 ? `about 1 in ${Math.round(1 / Math.max(base, 0.005))}` : `about ${Math.round(base * 10)} in 10`);

/** What was learnt, each as two plain bars: theirs against everyone's. Anything wrong can be switched off. */
export function Look({ me, f }: { me: Taste; f: Facts }) {
  const { taste, leans, you } = me, used = new Set(taste.map((t) => t.group)), off = leans.filter((l) => you.off.includes(l.id));
  const more = leans.filter((l) => !taste.includes(l) && !you.off.includes(l.id) && !used.has(l.group) && l.n >= 2 && l.z > 0.4).slice(0, 5), turned = you.no.filter((s) => placeOf(f, s) >= 0);
  const set = (id: string, on: boolean) => change((y) => ({ ...y, on: on ? [...new Set([...y.on, id])] : y.on.filter((x) => x !== id), off: on ? y.off.filter((x) => x !== id) : [...new Set([...y.off, id])] }));
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="card p-4 sm:p-5">
        <h3 className="t-h3">{taste.length ? "What yours have in common" : "Nothing stands out yet"}</h3>
        <p className="mt-0.5 text-sm t-mid">{taste.length ? "Wrong about something? Switch it off and every list here changes." : "Yours look much like the market as a whole. Open a few more, or add something from the list beside this."}</p>
        <ul className="mt-2 divide-y divide-hairline">{taste.map((t, i) => <Row key={t.id} t={t} i={i} onOff={() => set(t.id, false)} />)}</ul>
        {taste.length > 0 && <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs t-muted"><span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full bg-mark" />Yours</span><span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full bg-border-strong" />All {f.s.length} companies</span></p>}
      </section>
      <div className="flex flex-col gap-4">
        {more.length + off.length > 0 && (
          <section className="card p-4 sm:p-5">
            <h3 className="t-h3">Add something</h3>
            <p className="mt-0.5 text-sm t-mid">Weaker signs, or ones you switched off.</p>
            <ul className="mt-3 flex flex-wrap gap-2">{[...off, ...more].map((l) => <li key={l.id}><button type="button" onClick={() => set(l.id, true)} title={l.rule} className="pill !min-h-10"><Plus aria-hidden className="mr-1 h-3.5 w-3.5" />{l.one}</button></li>)}</ul>
          </section>
        )}
        {turned.length > 0 && (
          <section className="card p-4 sm:p-5">
            <h3 className="t-h3">Turned down</h3>
            <p className="mt-0.5 text-sm t-mid">These count against their kind. Tap one to bring it back.</p>
            <ul className="mt-3 flex flex-wrap gap-2">{turned.slice(-12).map((s) => <li key={s}><button type="button" onClick={() => change((y) => ({ ...y, no: y.no.filter((x) => x !== s) }))} className="pill !min-h-10">{f.n[placeOf(f, s)]}</button></li>)}</ul>
          </section>
        )}
      </div>
    </div>
  );
}

function Row({ t, i, onOff }: { t: Lean; i: number; onOff: () => void }) {
  const bar = (share: number, tone: string, late: number) => <span aria-hidden className="block h-2.5 rounded-full bg-bg-2"><span className={cn("bar-in block h-full rounded-full", tone)} style={{ width: `${Math.max(2, share * 100)}%`, ["--i" as string]: i * 3 + late }} /></span>;
  return (
    <li className="py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-[15px] font-semibold">{t.one}</p><p className="text-xs t-muted">{t.rule}</p></div>
        <button type="button" role="switch" aria-checked onClick={onOff} aria-label={`Count “${t.one}”`} className="-my-1.5 flex h-11 w-14 shrink-0 items-center justify-end"><span className="flex h-6 w-11 items-center justify-end rounded-full bg-brand p-0.5"><span className="h-5 w-5 rounded-full bg-card" /></span></button>
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-x-3 gap-y-1.5 text-sm">
        {bar(t.n / t.of, "bg-mark", 0)}<span className="text-right font-medium tabular-nums">{t.n} of your {t.of}</span>
        {bar(t.base, "bg-border-strong", 1)}<span className="text-right tabular-nums t-muted">{usual(t.base)}</span>
      </div>
    </li>
  );
}
