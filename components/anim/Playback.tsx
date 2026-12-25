"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { still } from "@/components/anim/canvas";
import { cn } from "@/lib/utils";

/**
 * A picture that runs from 0 to 1, like a short film. It plays once when it is first in view, or
 * waits at its first frame with `auto` off, and can be paused, dragged and played again. Under "less motion" it shows its last frame and
 * the slider still works. `draw` is called for every frame, so it must not set state.
 */
export function usePlayback(draw: (p: number) => void, seconds: number, { ready = true, auto = true }: { /** The figures have arrived. */ ready?: boolean; auto?: boolean } = {}) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLInputElement>(null), v = useRef({ p: 1, raf: 0, last: 0, begun: false });
  const [playing, setPlaying] = useState(false), [done, setDone] = useState(true), [calm, setCalm] = useState(false);
  const frame = useRef(draw);
  frame.current = draw;

  const show = useCallback((p: number) => { v.current.p = p; frame.current(p); if (bar.current) bar.current.value = String(Math.round(p * 1000)); }, []);
  const stop = useCallback(() => { cancelAnimationFrame(v.current.raf); v.current.raf = 0; setPlaying(false); }, []);
  const play = useCallback(() => {
    const s = v.current;
    if (s.raf) return;
    s.begun = true;
    if (s.p >= 1) show(0);
    s.last = performance.now(); setPlaying(true); setDone(false);
    const step = (now: number) => {
      // A slow frame, or a tab that was in the background, does not skip ahead. The first frame can carry a time from before "play".
      const p = Math.min(1, s.p + Math.max(0, Math.min(60, now - s.last)) / 1000 / seconds);
      s.last = now; show(p);
      if (p < 1) s.raf = requestAnimationFrame(step); else { s.raf = 0; setPlaying(false); setDone(true); }
    };
    s.raf = requestAnimationFrame(step);
  }, [seconds, show]);

  useEffect(() => { setCalm(still()); const s = v.current; return () => { cancelAnimationFrame(s.raf); s.raf = 0; }; }, []);
  useEffect(() => {
    if (!ready || !box.current) return;
    if (!auto && !v.current.begun && !still()) { v.current.begun = true; v.current.p = 0; setDone(false); }
    show(v.current.p);
    if (!auto || v.current.begun || still()) return;
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting && !v.current.begun) { look.disconnect(); play(); } }, { threshold: 0.6 });
    look.observe(box.current);
    return () => look.disconnect();
  }, [ready, auto, play, show]);

  return { box, bar, playing, done, calm, play, stop, seek: (p: number) => { v.current.begun = true; stop(); setDone(p >= 1); show(p); }, at: () => v.current.p, again: () => show(v.current.p) };
}

/** Play or pause, and a line to drag along. */
export function PlayBar({ film, from, to, label, className }: { film: ReturnType<typeof usePlayback>; from: string; to: string; label: string; className?: string }) {
  const { bar, playing, done, calm, play, stop, seek } = film;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {!calm && <button type="button" onClick={playing ? stop : play} aria-label={playing ? "Pause" : done ? "Play from the start" : "Play"} className="btn-brand !min-h-11 !min-w-11 shrink-0 !rounded-full !px-3">{playing ? <Pause className="h-4 w-4" /> : done ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>}
      <span className="shrink-0 text-xs tabular-nums t-muted">{from}</span>
      <input ref={bar} type="range" min={0} max={1000} defaultValue={1000} aria-label={label} onChange={(e) => seek(Number(e.target.value) / 1000)} className="h-11 min-w-0 flex-1 accent-[rgb(var(--brand))]" />
      <span className="shrink-0 text-xs tabular-nums t-muted">{to}</span>
    </div>
  );
}
