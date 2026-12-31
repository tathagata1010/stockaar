"use client";

import { useEffect, useRef, useState } from "react";
import { still } from "@/components/anim/canvas";
import { cn } from "@/lib/utils";

export type Exchange = { id: string; label: string; ask: string; lines: string[] };

/** A question put to an assistant, and what it gets back from us today. Types itself once, when it is reached. */
export function AskDemo({ list }: { list: Exchange[] }) {
  const [on, setOn] = useState(0), [step, setStep] = useState(0), [run, setRun] = useState(0), box = useRef<HTMLDivElement>(null);
  const { ask, lines } = list[on], typed = Math.min(ask.length, step * 2), looking = typed >= ask.length, ready = step * 2 >= ask.length + 44;
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setRun((r) => r + 1); look.disconnect(); } }, { threshold: 0.5 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => {
    if (!run) return;
    if (still()) { setStep(999); return; }
    setStep(0);
    const t = setInterval(() => setStep((s) => { if (s * 2 >= list[on].ask.length + 44) clearInterval(t); return s + 1; }), 34);
    return () => clearInterval(t);
  }, [run, on, list]);
  return (
    <div ref={box}>
      <div role="group" aria-label="Example questions" className="rail">{list.map((x, i) => <button key={x.id} type="button" className="pill" aria-pressed={i === on} onClick={() => { setOn(i); setRun((r) => r + 1); }}>{x.label}</button>)}</div>
      <p className="sr-only">{ask} {lines.join(" ")}</p>
      <div aria-hidden className="mt-4 min-h-[15.5rem] space-y-3 text-sm sm:min-h-[12rem]">
        <p className="ml-auto w-fit max-w-[88%] rounded-lg rounded-br-sm bg-brand px-3.5 py-2.5 text-brand-fg">{ask.slice(0, typed)}<span className="opacity-0">{ask.slice(typed)}</span></p>
        {looking && !ready && <p className="flex w-fit items-center gap-2 rounded-lg bg-bg-2 px-3.5 py-2.5 t-mid">{[0, 1, 2].map((i) => <span key={i} className={cn("h-1.5 w-1.5 rounded-full transition-colors duration-200", Math.floor(step / 5) % 3 === i ? "bg-mark" : "bg-border-strong")} />)}Looking it up</p>}
        {ready && <div className="max-w-[94%] space-y-1.5 rounded-lg rounded-bl-sm bg-bg-2 px-3.5 py-2.5 leading-relaxed">{lines.map((l, i) => <p key={`${on}-${i}`} className="arrive" style={{ animationDelay: `${i * 160}ms` }}>{l}</p>)}</div>}
      </div>
    </div>
  );
}
