"use client";

import { useCallback, useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import type { Look } from "@/lib/dots";
import { luckyOf, timesText } from "@/lib/ipo-view";

/** Where you stand among the hundred: near the middle, so that you are easy to find. */
const YOU = 50, PEOPLE = 100, HEAD = 26;

function rows(count: number, across: number, w: number, top: number, step: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => { const row = Math.floor(i / across), inRow = Math.min(across, count - row * across); return { x: w / 2 + ((i % across) - (inRow - 1) / 2) * step, y: top + (row + 0.5) * step }; });
}
/** Those drawn stand above, and everyone else below. */
function crowd(won: ReadonlySet<number>, drawn: boolean, w: number, h: number): Look[] {
  const across = w > 420 ? 20 : 17, tall = Math.ceil(PEOPLE / across), step = Math.min((w - 8) / across, (h - HEAD * 2) / (tall + Math.max(2, Math.ceil(won.size / across)))), up = [...won].sort((a, b) => a - b), rest = Array.from({ length: PEOPLE }, (_, i) => i).filter((i) => !won.has(i));
  const low = h - Math.ceil(rest.length / across) * step, high = rows(up.length, across, w, HEAD, step), floor = rows(rest.length, across, w, low, step), out: Look[] = [];
  up.forEach((who, i) => { out[who] = { ...high[i], r: step * 0.38, c: "d1" }; });
  rest.forEach((who, i) => { out[who] = { ...floor[i], r: step * 0.38, c: "soft", a: drawn ? 0.75 : 1 }; });
  out[YOU] = { ...out[YOU], c: "mark", r: step * 0.46, a: 1 };
  return out;
}

export type Drawn = { s: string; n: string; times: number };
/** A lottery for a hundred people who each asked for one lot. It shows what "8 times" means for one of them. */
export function Draw({ issues }: { issues: Drawn[] }) {
  const [which, setWhich] = useState(0), [won, setWon] = useState<ReadonlySet<number>>(new Set()), [turn, setTurn] = useState(0), [wins, setWins] = useState(0);
  const issue = issues[which], k = luckyOf(issue.times), mine = won.has(YOU);
  const place = useCallback((w: number, h: number) => crowd(won, turn > 0, w, h), [won, turn]);
  const again = () => {
    const all = Array.from({ length: PEOPLE }, (_, i) => i);
    for (let i = 0; i < k; i++) { const j = i + Math.floor(Math.random() * (PEOPLE - i)); [all[i], all[j]] = [all[j], all[i]]; }
    const now = new Set(all.slice(0, k));
    setWon(now); setTurn((t) => t + 1); if (now.has(YOU)) setWins((v) => v + 1);
  };
  return (
    <div>
      {issues.length > 1 && <div role="group" aria-label="Which IPO" className="rail">{issues.map((i, at) => <button key={i.s} type="button" className="pill" aria-pressed={at === which} onClick={() => { setWhich(at); setWon(new Set()); setTurn(0); setWins(0); }}>{i.n}</button>)}</div>}
      <p className="mt-4 text-xl font-semibold leading-snug tracking-tight">{k >= PEOPLE ? "Everyone who asks gets shares." : <>About {k} in 100 get shares.</>}</p>
      <p className="mt-1 text-sm t-mid">Small investors asked for {timesText(issue.times)} times the shares kept for them.{k < PEOPLE && " Then lots are drawn, and each person drawn gets one."}</p>
      <DotStage scene={`${issue.s}-${turn}`} place={place} className="mt-3 h-[190px]">
        {() => <span aria-hidden className="pointer-events-none on-chart t-muted"><span className="absolute inset-x-0 top-0 text-center">{turn ? `${won.size} drawn, one lot each` : "Whoever is drawn moves up here"}</span></span>}
      </DotStage>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn-brand" onClick={again}>{turn ? "Draw again" : "Draw the lots"}</button>
        <p aria-live="polite" className="min-w-0 flex-1 text-sm">
          {turn ? <><span className="font-medium">{mine ? "You got one lot." : "Nothing for you this time."}</span> <span className="tabular-nums t-muted">{turn} {turn === 1 ? "draw" : "draws"}, {wins || "no"} {wins === 1 ? "lot" : "lots"}.</span></> : <span className="t-muted"><span aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-mark align-middle" />This one is you.</span>}
        </p>
      </div>
    </div>
  );
}
