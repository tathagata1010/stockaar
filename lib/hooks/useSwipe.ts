"use client";

import { useRef, type TouchEvent } from "react";

/** Something under the finger that moves sideways itself: a scrolling row, a slider, a chart being read. */
function busy(from: EventTarget, edge: Element): boolean {
  for (let el = from as Element | null; el && el !== edge.parentElement; el = el.parentElement) {
    if (el.matches("input, select, textarea, canvas, .recharts-wrapper, [data-noswipe]")) return true;
    const css = getComputedStyle(el);
    if (/auto|scroll/.test(css.overflowX) && el.scrollWidth > el.clientWidth + 4) return true;
    if (/pan-y|none/.test(css.touchAction)) return true;
  }
  return false;
}

/**
 * Calls `go` after a quick flick: "left" means the finger moved left, so the next thing.
 * Spread the result on the element. The outer 24 pixels are left to the phone's own back gesture.
 */
export function useSwipe(go: (way: "left" | "right" | "down") => void) {
  const from = useRef<{ x: number; y: number; at: number; top: boolean } | null>(null);
  return {
    onTouchStart(e: TouchEvent<HTMLElement>) {
      const t = e.touches[0];
      from.current = e.touches.length > 1 || t.clientX < 24 || t.clientX > window.innerWidth - 24 || busy(e.target, e.currentTarget) ? null : { x: t.clientX, y: t.clientY, at: Date.now(), top: !(e.target as Element).closest("[data-scrolls]")?.scrollTop };
    },
    onTouchEnd(e: TouchEvent<HTMLElement>) {
      const a = from.current, t = e.changedTouches[0];
      from.current = null;
      if (!a || !t || Date.now() - a.at > 700 || window.getSelection()?.toString()) return;
      const dx = t.clientX - a.x, dy = t.clientY - a.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(dx < 0 ? "left" : "right");
      else if (dy > 90 && dy > Math.abs(dx) * 2 && a.top) go("down");
    },
  };
}
