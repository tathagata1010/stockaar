"use client";

import { useEffect, useRef, useState } from "react";
import { DotStage, Words } from "@/components/anim/DotStage";
import { still } from "@/components/anim/canvas";
import { Segmented } from "@/components/ui/ViewPanel";
import { asHive, type Look } from "@/lib/dots";

/** Who we are in three pictures made of the same dots: the companies, the rules that sort them, and the one person who builds it. */
export function AboutDots({ companies, scans }: { companies: number; scans: number }) {
  const [at, setAt] = useState(0), [near, setNear] = useState(false), touched = useRef(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.5 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  // Tells itself once, then waits to be asked.
  useEffect(() => {
    if (!near || still()) return;
    const t = [1, 2].map((k) => setTimeout(() => { if (!touched.current) setAt(k); }, k * 2900));
    return () => t.forEach(clearTimeout);
  }, [near]);
  const steps = [{ id: "companies", label: "Companies", says: `${companies} companies, a dot for each.` }, { id: "rules", label: "Rules", says: `${scans} scans sort them, and every rule is shown.` }, { id: "person", label: "People", says: "One person builds it, and reads every message." }];
  const place = (w: number, h: number): Look[] => {
    const all = asHive(companies, w, h, () => "d1");
    if (at === 0) return all;
    const few = at === 1 ? asHive(scans, w, h, () => "d2") : [{ x: w / 2, y: h / 2, r: Math.min(w, h) * 0.2, c: "mark" as const }];
    // The rest gather behind the ones that stay.
    return all.map((l, i) => few[i] ?? { x: w / 2 + (l.x - w / 2) * 0.3, y: h / 2 + (l.y - h / 2) * 0.3, r: 0, c: "soft", a: 0 });
  };
  return (
    <div ref={box} className="card grid items-center gap-x-8 p-4 sm:grid-cols-2 sm:p-5">
      <div>
        <Segmented label="Picture" options={steps} value={steps[at].id} onChange={(id) => { touched.current = true; setAt(steps.findIndex((s) => s.id === id)); }} />
        <p aria-live="polite" className="mt-3 min-h-[3.2rem] text-xl font-semibold leading-snug"><Words text={steps[at].says} /></p>
      </div>
      <DotStage scene={String(at)} place={place} wait={!near} className="h-[210px]" />
    </div>
  );
}
