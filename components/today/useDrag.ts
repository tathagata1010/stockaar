"use client";

import { useRef, type PointerEvent } from "react";

const FAR = 92, FLICK = 0.55;

/**
 * A card that follows the finger sideways. Let go far enough out, or with a flick, and `go` is told
 * which way it went; otherwise it springs back. Up and down still scroll the page. Anything marked
 * data-noswipe keeps its own touch.
 */
export function useDrag(go: (way: -1 | 1) => void, ready: boolean) {
  const at = useRef<{ id: number; x: number; y: number; t: number; dx: number; on: boolean } | null>(null);
  const move = (el: HTMLElement, dx: number) => { el.style.transform = `translateX(${dx}px) rotate(${dx * 0.045}deg)`; el.style.setProperty("--pull", String(Math.max(-1, Math.min(1, dx / FAR)))); };
  const rest = (el: HTMLElement) => { el.style.transition = "transform 260ms var(--ease-out)"; el.style.transform = ""; el.style.setProperty("--pull", "0"); };
  const end = (e: PointerEvent<HTMLElement>, given: boolean) => {
    const a = at.current, el = e.currentTarget;
    at.current = null;
    if (!a?.on) return;
    const fast = Math.abs(a.dx) / Math.max(1, e.timeStamp - a.t) > FLICK && Math.abs(a.dx) > 36;
    rest(el);
    if (given && (Math.abs(a.dx) > FAR || fast)) go(a.dx > 0 ? 1 : -1);
  };
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!ready || !e.isPrimary || e.button || (e.target as Element).closest("input, [data-noswipe]")) return;
      at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const a = at.current;
      if (!a || a.id !== e.pointerId) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { at.current = null; return; }
        if (Math.abs(dx) < 9) return;
        a.on = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.style.transition = "none";
      }
      a.dx = dx;
      move(e.currentTarget, dx);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, true),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, false),
    // The click that follows a drag is not a tap on what was under the finger.
    onClickCapture(e: React.MouseEvent<HTMLElement>) { if (Math.abs(parseFloat(e.currentTarget.style.getPropertyValue("--pull") || "0")) > 0.1) { e.preventDefault(); e.stopPropagation(); } },
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
  };
}
