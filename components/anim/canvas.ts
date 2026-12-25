import { useEffect, useRef, useState, type RefObject } from "react";
import type { Ink } from "@/lib/dots";

const VARS: Record<Ink, string> = { up: "--accent", down: "--danger", warn: "--warning", d1: "--d-1", d2: "--d-2", d3: "--d-3", d4: "--d-4", soft: "--border-strong", mark: "--mark", fg: "--fg" };
export type Rgb = [number, number, number];
/** The theme's colours as numbers, which a canvas needs. */
export function readInks(): Record<Ink, Rgb> {
  const css = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.entries(VARS).map(([k, v]) => [k, css.getPropertyValue(v).trim().split(/\s+/).map(Number) as Rgb])) as Record<Ink, Rgb>;
}
export const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Keeps a canvas as sharp as the screen. Returns its size, as a new object when the size or the theme has changed. `cleared` runs each time the canvas is wiped. */
export function useCanvas(canvas: RefObject<HTMLCanvasElement | null>, cleared: () => void): { w: number; h: number } | null {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null), then = useRef(cleared);
  then.current = cleared;
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const fit = () => {
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      setSize((was) => (was?.w === w && was.h === h ? was : { w, h }));
      then.current();
    };
    fit();
    const size = new ResizeObserver(fit); size.observe(c);
    const theme = new MutationObserver(() => setSize((was) => was && { ...was })); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { size.disconnect(); theme.disconnect(); };
  }, [canvas]);
  return size;
}
