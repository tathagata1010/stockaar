"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useBackCloses } from "@/lib/hooks/useDismiss";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { cn } from "@/lib/utils";

/** What lies under the sheet. The bar itself stays usable, so the way out is where the way in was. */
const UNDER = "header, #page, footer, .pager-bar, .above-bar, .skip";

/**
 * A panel that rises from the bar at the foot of a phone and stops above it. It closes with a
 * flick down, the page behind it, the cross, Escape, Android's back button or the bar.
 */
export function BarSheet({ title, icon, onClose, children, foot, tall }: { title: ReactNode; icon?: ReactNode; onClose: () => void; children: ReactNode; /** Stays at the thumb while the rest scrolls. */ foot?: ReactNode; /** Keeps one height, so that nothing moves while its contents change. */ tall?: boolean }) {
  const head = useRef<HTMLHeadingElement>(null);
  const swipe = useSwipe((way) => { if (way === "down") onClose(); });
  useBackCloses(true, onClose);
  useEffect(() => {
    const root = document.documentElement, from = document.activeElement as HTMLElement | null, scroll = document.body.style.overflow;
    const under = [...document.querySelectorAll<HTMLElement>(UNDER)].filter((e) => !e.inert);
    // Deep in a page the tabs have made room for its own bar. They come back to hold this up.
    root.removeAttribute("data-down");
    root.setAttribute("data-sheet", "");
    document.body.style.overflow = "hidden";
    under.forEach((e) => { e.inert = true; });
    head.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      under.forEach((e) => { e.inert = false; });
      document.body.style.overflow = scroll;
      root.removeAttribute("data-sheet");
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, [onClose]);

  return createPortal(
    <div className="lg:hidden">
      <div aria-hidden onClick={onClose} className="veil-in fixed inset-0 z-[41] bg-black/50" />
      <section role="dialog" aria-labelledby="sheet-title" {...swipe} className={cn("bar-sheet sheet-up fixed inset-x-0 z-[42] mx-auto flex max-w-xl flex-col overflow-hidden rounded-t-2xl bg-card", tall && "is-tall")}>
        <span aria-hidden className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border-strong" />
        <div className="flex shrink-0 items-center gap-2.5 pl-4 pr-1.5">
          {icon}
          <h2 ref={head} id="sheet-title" tabIndex={-1} className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight outline-none">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-12 w-12 shrink-0 place-items-center rounded-full t-mid"><X className="h-5 w-5" /></button>
        </div>
        <div data-scrolls className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {foot && <div className="shrink-0 border-t border-border">{foot}</div>}
      </section>
    </div>,
    document.body,
  );
}
