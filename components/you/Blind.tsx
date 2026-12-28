"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { ShareText } from "@/components/play/ShareText";
import { StockLogo } from "@/components/StockLogo";
import { change } from "@/components/you/store";
import type { Taste } from "@/components/you/useTaste";
import { blindPair, blindSays, BLIND, placeOf, seedOf, type Facts } from "@/lib/taste";
import { dayOf, type You } from "@/lib/you";
import { whole } from "@/lib/you-made";
import { cn } from "@/lib/utils";

const ROUNDS = 5;

const LINES: { k: (typeof BLIND)[number]["k"]; label: string; text: (v: number) => string; signed?: boolean }[] = [
  { k: "ey", label: "Profit, latest quarter against a year ago", text: whole, signed: true },
  { k: "pe", label: "Price paid for ₹1 of yearly profit", text: (v) => `₹${v.toFixed(0)}` },
  { k: "de", label: "Owed for every ₹100 of its own money", text: (v) => `₹${v.toFixed(0)}` },
  { k: "y", label: "Share price over one year", text: whole, signed: true },
];

/** Two companies known only by their figures. The names come after the choice, so it is about the figures and nothing else. */
export function Blind({ me, f }: { me: Taste; f: Facts }) {
  const { you } = me, today = dayOf(Date.now()), played = you.blind.filter((b) => b.day === today), round = played.length;
  const [shown, setShown] = useState<{ pair: [number, number]; won: number } | null>(null);
  const next = useMemo(() => (round < ROUNDS ? blindPair(f, seedOf(today) + round * 7919, new Set([...Object.keys(you.c), ...you.pick, ...me.held, ...you.no, ...you.blind.flatMap((b) => [b.won, b.lost])])) : null), [f, round, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const pair = shown?.pair ?? next, step = shown ? round - 1 : round;

  if (!pair) return <Result f={f} you={you} played={played} />;
  const choose = (won: number, lost: number) => { setShown({ pair, won }); change((y) => ({ ...y, blind: [...y.blind, { day: today, won: f.s[won], lost: f.s[lost] }].slice(-60) })); };
  return (
    <div>
      <div role="img" aria-label={`Pair ${step + 1} of ${ROUNDS}`} className="mb-4 flex justify-center gap-1.5">{Array.from({ length: ROUNDS }, (_, i) => <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300", i === step ? "w-6 bg-mark" : i < step ? "w-1.5 bg-mark" : "w-1.5 bg-border-strong")} />)}</div>
      <div key={step}>
        <div className="grid grid-cols-2 gap-3">
          {pair.map((i, j) => (
            <div key={i} className="relative flex min-h-[76px] flex-col items-center text-center">
              {shown ? (
                <Link href={`/stock/${encodeURIComponent(f.s[i])}`} className="group flex flex-col items-center">
                  <span className={cn("chain-stop rounded-full", shown.won === i && "outline outline-2 outline-offset-2 outline-mark")}><StockLogo symbol={f.s[i]} size="md" /></span>
                  <span className="mt-1.5 line-clamp-2 text-sm font-semibold leading-tight group-hover:underline">{f.n[i]}</span>
                </Link>
              ) : <><span aria-hidden className={cn("grid h-10 w-10 place-items-center rounded-full border-2 border-dashed text-lg font-semibold", j ? "border-d2 text-d2" : "border-d1 text-d1")}>?</span><span className="mt-1.5 text-sm font-semibold">{j ? "Company B" : "Company A"}</span></>}
              {shown?.won === i && <Burst n={14} far={40} />}
            </div>
          ))}
        </div>
        <dl className="mt-3 space-y-3">
          {LINES.map(({ k, label, text, signed }, row) => {
            const top = Math.max(...pair.map((i) => Math.abs(f[k][i]!)), 0.01);
            return (
              <div key={k}>
                <dt className="text-center text-xs t-muted">{label}</dt>
                <dd className="mt-1 grid grid-cols-2 gap-1.5">
                  {pair.map((i, j) => {
                    const v = f[k][i]!;
                    return (
                      <span key={i} className={cn("flex items-center gap-2.5", j === 0 && "flex-row-reverse")}>
                        <span aria-hidden className="h-3 min-w-0 flex-1"><span className={cn("bar-in block h-full", j ? "rounded-r-[4px] bg-d2" : "from-right ml-auto rounded-l-[4px] bg-d1", v < 0 && "opacity-35")} style={{ width: `${Math.max(3, (Math.abs(v) / top) * 100)}%`, ["--i" as string]: row * 3 }} /></span>
                        <span className={cn("w-14 shrink-0 text-sm font-semibold tabular-nums", j === 0 ? "text-left" : "text-right", signed && v < 0 && "text-danger")}><span className="sr-only">{j ? "B" : "A"}: </span>{text(v)}</span>
                      </span>
                    );
                  })}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <div className="mt-5">
        {shown ? <button type="button" onClick={() => setShown(null)} className="btn-brand !min-h-12 w-full">{round < ROUNDS ? "Next pair" : "What it says about you"}<ArrowRight className="h-4 w-4" /></button>
          : <div className="grid grid-cols-2 gap-3">{pair.map((i, j) => <button key={i} type="button" onClick={() => choose(i, pair[1 - j])} className="btn-brand !min-h-12">Choose {j ? "B" : "A"}</button>)}</div>}
      </div>
    </div>
  );
}

function Result({ f, you, played }: { f: Facts; you: You; played: You["blind"] }) {
  const now = blindSays(f, played), ever = you.blind.length > played.length ? blindSays(f, you.blind) : null, said = now ?? ever;
  if (!said) return <p className="text-sm t-mid">There is no fair pair to show right now. Come back tomorrow.</p>;
  return (
    <div>
      <p className="text-lg font-semibold leading-snug">{said.text}</p>
      {said.of <= ROUNDS && <ul className="mt-4 space-y-2.5">
        {said.took.map((t, i) => (
          <li key={t.what} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className="t-mid first-letter:uppercase">{t.what}</span>
            <span aria-hidden className="flex gap-1.5">{Array.from({ length: said.of }, (_, k) => <span key={k} className={cn("dot-in h-3 w-3 rounded-full", k < t.n ? "bg-mark" : "bg-bg-2")} style={{ ["--i" as string]: i * 2 + k }} />)}</span>
            <span className="tabular-nums t-muted">{t.n} of {said.of}</span>
          </li>
        ))}
      </ul>}
      <p className="mt-5 text-sm font-medium">The ones you chose</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {played.map((b) => <li key={b.won}><Link href={`/stock/${encodeURIComponent(b.won)}`} className="pill !min-h-10"><StockLogo symbol={b.won} size="xs" /><span className="ml-2">{f.n[placeOf(f, b.won)] ?? b.won}</span></Link></li>)}
      </ul>
      {ever && <p className="mt-4 text-sm t-mid">Over all {ever.of} so far: {ever.text}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <ShareText label="Ask a friend" text={`I chose between companies without seeing their names. ${said.text} What would you pick? ${typeof window === "undefined" ? "" : window.location.origin}/you`} />
        <span className="text-sm t-muted">Five new pairs tomorrow.</span>
      </div>
    </div>
  );
}
