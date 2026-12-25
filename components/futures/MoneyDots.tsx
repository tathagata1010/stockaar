"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import { asColumns, type Look } from "@/lib/dots";
import type { FundDay } from "@/lib/futures";

const EACH = 100;
const crore = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")} Cr`;
/** One day of buying and selling by the two kinds of large investor. Each dot is ₹100 crore of shares. */
export function MoneyDots({ day }: { day: FundDay }) {
  const [near, setNear] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.4 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  const sums = [...day.fii, ...day.dii], key = sums.join();
  const build = useCallback((w: number, h: number) => asColumns(key.split(",").map((v) => Math.max(1, Math.round(Number(v) / EACH))), w, h, { inks: (k) => (k < 2 ? "d1" : "d3"), top: 26, foot: 22, most: 6, fill: 0.74 }), [key]);
  const looks = useCallback((w: number, h: number): Look[] => { const { looks: all, columns } = build(w, h); return all.map((l) => { const k = columns.findIndex((c) => Math.abs(l.x - c.x) <= c.wide / 2); return { ...l, a: k % 2 ? 0.45 : 1 }; }); }, [build]);
  return (
    <div ref={box}>
      <DotStage scene={day.day} place={looks} from="top" wait={!near} className="h-[230px]">
        {({ w, h }) => build(w, h).columns.map((c, k) => (
          <span key={k} className="pointer-events-none contents">
            {near && <span className="arrive absolute text-center text-sm font-semibold tabular-nums" style={{ left: c.x - c.wide / 2, width: c.wide, top: c.top - 24, animationDelay: "1400ms" }}>{Math.round(sums[k]).toLocaleString("en-IN")}</span>}
            <span className="absolute text-center text-xs t-muted" style={{ left: c.x - c.wide / 2, width: c.wide, top: h - 17 }}>{k % 2 ? "Sold" : "Bought"}</span>
          </span>
        ))}
      </DotStage>
      <div className="mt-1 grid grid-cols-2 border-t border-hairline pt-2 text-center text-sm">
        {([["Foreign funds", day.fii], ["Indian funds", day.dii]] as const).map(([name, [b, s]]) => <p key={name}><span className="block font-medium">{name}</span><span className="t-mid">{b >= s ? "Bought" : "Sold"} {crore(Math.abs(b - s))} more</span></p>)}
      </div>
    </div>
  );
}
