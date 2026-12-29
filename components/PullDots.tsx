"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { knock } from "@/components/saved/useFollow";
import { freshPulse } from "@/lib/live";
import { cn } from "@/lib/utils";

const FAR = 72;

/**
 * Pulling a page down fetches it again. Browsers do this by themselves, but an app on an iPhone's
 * home screen has nothing like it, so this runs only there (data-app="ios", set in lib/theme-script.ts).
 */
export function PullDots() {
  const router = useRouter(), box = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(false), working = useRef(false);
  useEffect(() => {
    if (document.documentElement.dataset.app !== "ios") return;
    let from: { x: number; y: number } | null = null, pulled = 0;
    const show = (px: number) => { pulled = px; const el = box.current; if (!el) return; el.style.transform = `translate(-50%, ${px - 48}px)`; el.style.opacity = String(Math.min(1, px / 40)); el.style.setProperty("--pulled", String(Math.min(1, px / FAR))); };
    const start = (e: TouchEvent) => {
      const at = e.target as Element;
      from = working.current || window.scrollY > 0 || e.touches.length > 1 || at.closest("dialog, [role=dialog], [role=combobox], canvas, input, [data-noswipe]") || document.querySelector("dialog[open], [role=dialog]") ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dx = Math.abs(e.touches[0].clientX - from.x), dy = e.touches[0].clientY - from.y;
      if (window.scrollY > 0 || dy < 0 || (pulled === 0 && dx > dy)) { from = null; show(0); return; }
      const was = pulled;
      // It gets heavier the further it goes.
      show(Math.min(110, dy * 0.45));
      if (was < FAR && pulled >= FAR) knock();
    };
    const end = () => {
      if (!from) return;
      from = null;
      if (pulled < FAR) { show(0); return; }
      working.current = true;
      setBusy(true);
      show(FAR);
      router.refresh();
      void Promise.all([freshPulse(), new Promise((r) => setTimeout(r, 1_100))]).then(() => { working.current = false; setBusy(false); show(0); });
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => { window.removeEventListener("touchstart", start); window.removeEventListener("touchmove", move); window.removeEventListener("touchend", end); window.removeEventListener("touchcancel", end); };
  }, [router]);
  return (
    <div ref={box} role="status" className={cn("pull-dots pointer-events-none fixed left-1/2 top-14 z-[39] flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 opacity-0 shadow-pop", busy && "is-busy")} style={{ transform: "translate(-50%, -48px)" }}>
      <i /><i /><i /><span className="sr-only">{busy ? "Fetching the latest" : ""}</span>
    </div>
  );
}
