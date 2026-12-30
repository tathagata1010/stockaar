import { useEffect, useRef, type RefObject } from "react";
import { readInks, still, useCanvas } from "@/components/anim/canvas";
import { Show } from "@/components/newyear/show";
import type { Look } from "@/lib/dots";

/** Fireworks on a canvas, kept at the size of the screen and in the theme's colours. `looks` is what stands there when nothing moves. */
export function useShow(canvas: RefObject<HTMLCanvasElement | null>, looks: (w: number, h: number) => Look[]) {
  const show = useRef<Show | null>(null), now = useRef(looks);
  now.current = looks;
  const size = useCanvas(canvas, () => show.current?.wake());
  useEffect(() => {
    if (!size) return;
    const ink = readInks();
    show.current ??= new Show(canvas.current!, ink, still());
    show.current.fit(size.w, size.h, ink, now.current(size.w, size.h));
  }, [size, canvas]);
  useEffect(() => () => { show.current?.stop(); show.current = null; }, []);
  return { show, size };
}

/** A rocket every few seconds for half a minute, then the sky rests. Starts again when `again` changes. */
export function useRockets(show: RefObject<Show | null>, on: boolean, again: unknown, high: number, far = 30_000, /** Less than 1 for more of them. */ gap = 1) {
  useEffect(() => {
    if (!on || still()) return;
    const from = Date.now();
    let t = 0;
    const next = () => { t = window.setTimeout(() => { if (Date.now() - from > far) return; if (document.visibilityState === "visible") show.current?.fireSomewhere(high); next(); }, (1400 + Math.random() * 1900) * gap); };
    next();
    return () => window.clearTimeout(t);
  }, [show, on, again, high, far, gap]);
}
