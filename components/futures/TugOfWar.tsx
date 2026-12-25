"use client";

import { useMemo, useRef } from "react";
import { readInks, useCanvas } from "@/components/anim/canvas";
import { PlayBar, usePlayback } from "@/components/anim/Playback";
import type { Who } from "@/lib/futures";

export type Tug = { days: string[]; rise: Record<Who, number[]>; nifty: (number | null)[] };
const TEAMS: { id: Who; name: string }[] = [{ id: "fii", name: "Foreign funds" }, { id: "client", name: "Everyone else" }, { id: "pro", name: "Brokers' own money" }, { id: "dii", name: "Indian funds" }];
const ROWS = 5, TOP = 22, LINE = 64;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** A year of bets on the index. Each side's hundred bets lean left for a fall and right for a rise, and jump across as minds change, with the Nifty drawn underneath. */
export function TugOfWar({ tug }: { tug: Tug }) {
  const { days, rise, nifty } = tug, last = days.length - 1;
  const canvas = useRef<HTMLCanvasElement>(null), date = useRef<HTMLSpanElement>(null), says = useRef<HTMLSpanElement>(null), falls = useRef<(HTMLSpanElement | null)[]>([]), rises = useRef<(HTMLSpanElement | null)[]>([]);
  const size = useCanvas(canvas, () => film.again());
  const plan = useMemo(() => {
    if (!size) return null;
    const { w, h } = size, each = (h - LINE) / TEAMS.length, pitch = Math.min((w / 2 - 5) / (100 / ROWS), (each - TOP - 6) / ROWS, 13), closes = nifty.filter((v): v is number => v !== null), lo = Math.min(...closes), hi = Math.max(...closes);
    return { w, h, each, pitch, inks: readInks(), Y: (v: number) => h - 6 - ((v - lo) / (hi - lo || 1)) * (LINE - 26), X: (i: number) => 4 + (i / last) * (w - 10) };
  }, [size, nifty, last]);

  const film = usePlayback((p) => {
    const c = canvas.current, g = c?.getContext("2d");
    if (!g || !plan) return;
    const f = p * last, near = Math.round(f), { w, h, each, pitch, inks, X, Y } = plan, mid = w / 2, r = pitch * 0.42, rgb = (k: keyof typeof inks, a = 1) => `rgba(${inks[k].join(",")},${a})`;
    // Averaged over a few days while it runs, so a bet is seen to cross; exact at both ends.
    const span = Math.min(5, f, last - f), loose = Math.min(4, 0.02 + (last - f) * 0.8, 0.02 + f * 0.8);
    const shareAt = (list: number[]) => { if (span < 0.5) return list[near]; let sum = 0; for (let s = -4; s <= 4; s++) { const at = f + (s / 4) * span, k = Math.min(last - 1, Math.floor(at)); sum += list[k] + (list[k + 1] - list[k]) * (at - k); } return sum / 9; };
    g.setTransform(c!.width / w, 0, 0, c!.width / w, 0, 0); g.clearRect(0, 0, w, h);
    g.strokeStyle = rgb("soft"); g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(mid, TOP); g.lineTo(mid, h - LINE); g.stroke(); g.setLineDash([]);
    TEAMS.forEach(({ id }, t) => {
      const share = Math.round(shareAt(rise[id]) * 10) / 10, top = t * each + TOP + 3 + r;
      for (let j = 0; j < 100; j++) {
        const s = ease(Math.max(0, Math.min(1, (share - j - 0.5) / loose + 0.5))), a = 99 - j;
        const x0 = mid - 4 - (Math.floor(a / ROWS) + 0.5) * pitch, y0 = top + (a % ROWS) * pitch, x1 = mid + 4 + (Math.floor(j / ROWS) + 0.5) * pitch, y1 = top + (j % ROWS) * pitch;
        g.fillStyle = rgb(s > 0.5 ? "up" : "down", 0.9);
        g.beginPath(); g.arc(x0 + (x1 - x0) * s, y0 + (y1 - y0) * s - Math.sin(Math.PI * s) * pitch * 2.4, r, 0, 7); g.fill();
      }
      const up = Math.round(rise[id][near]);
      if (falls.current[t]) falls.current[t]!.textContent = String(100 - up);
      if (rises.current[t]) rises.current[t]!.textContent = String(up);
    });
    g.strokeStyle = rgb("soft"); g.lineWidth = 1.5; g.lineJoin = "round";
    const run = (to: number) => { g.beginPath(); let on = false; for (let i = 0; i <= to; i++) { const v = nifty[i]; if (v === null) continue; if (on) g.lineTo(X(i), Y(v)); else g.moveTo(X(i), Y(v)); on = true; } g.stroke(); };
    run(last); g.strokeStyle = rgb("fg"); g.lineWidth = 2; run(near);
    const v = nifty.slice(0, near + 1).findLast((x) => x !== null);
    if (v) { g.fillStyle = rgb("mark"); g.beginPath(); g.arc(X(near), Y(v), 4.5, 0, 7); g.fill(); }
    const up = Math.round(rise.fii[near]);
    if (date.current) date.current.textContent = day(days[near]);
    if (says.current) says.current.textContent = up === 50 ? "Foreign funds are split down the middle" : `Foreign funds: ${Math.max(up, 100 - up)} of 100 bets are on a ${up > 50 ? "rise" : "fall"}`;
  }, 20);

  return (
    <div ref={film.box}>
      <p className="text-xl font-semibold tabular-nums leading-tight tracking-tight sm:text-2xl"><span ref={says}>&nbsp;</span></p>
      <p className="mt-0.5 text-sm tabular-nums t-mid"><span ref={date}>&nbsp;</span></p>
      <div aria-hidden className="mt-3 flex justify-between text-xs t-muted"><span>Bets on a fall</span><span>Bets on a rise</span></div>
      <div className="relative mt-1">
        <canvas ref={canvas} role="img" aria-label={`Of each hundred index futures bets on ${day(days[last])}: ${TEAMS.map((t) => `${t.name}, ${Math.round(rise[t.id][last])} on a rise`).join("; ")}`} className="block h-[372px] w-full sm:h-[420px]" />
        {plan && TEAMS.map(({ id, name }, t) => (
          <div key={id} aria-hidden className="pointer-events-none absolute inset-x-0 flex items-baseline justify-between text-sm" style={{ top: t * plan.each }}>
            <span ref={(e) => { falls.current[t] = e; }} className="w-10 font-semibold tabular-nums text-danger" />
            <span className="bg-card px-2 font-medium">{name}</span>
            <span ref={(e) => { rises.current[t] = e; }} className="w-10 text-right font-semibold tabular-nums text-accent" />
          </div>
        ))}
        {plan && <span aria-hidden className="absolute left-0 text-xs t-muted" style={{ bottom: LINE - 16 }}>Nifty 50</span>}
      </div>
      <PlayBar film={film} from={month(days[0])} to={month(days[last])} label="Day of the year" className="mt-2" />
    </div>
  );
}
