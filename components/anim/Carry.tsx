"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TIME = 460;

/**
 * Open a company from any list and its logo travels to the head of its page, so it is plain that
 * this is the one that was tapped. A copy makes the trip; the page itself is never held up for it.
 */
export function Carry() {
  const path = usePathname(), held = useRef<{ symbol: string; box: DOMRect; copy: HTMLElement; at: number } | null>(null);

  useEffect(() => {
    const pick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/stock/"]');
      const logo = link?.querySelector<HTMLElement>("[data-logo]");
      if (!link || !logo) return;
      held.current = { symbol: decodeURIComponent(link.pathname.split("/")[2] ?? ""), box: logo.getBoundingClientRect(), copy: logo.cloneNode(true) as HTMLElement, at: Date.now() };
    };
    document.addEventListener("click", pick, true);
    return () => document.removeEventListener("click", pick, true);
  }, []);

  useEffect(() => {
    const h = held.current;
    held.current = null;
    if (!h || Date.now() - h.at > 5_000 || decodeURIComponent(path) !== `/stock/${h.symbol}`) return;
    const until = performance.now() + 1_500;
    let raf = requestAnimationFrame(function look(now) {
      const to = document.querySelector<HTMLElement>("[data-hero-logo] [data-logo]");
      if (!to) { if (now < until) raf = requestAnimationFrame(look); return; }
      const r = to.getBoundingClientRect(), { box, copy } = h;
      if (!r.width || r.top < 0 || r.top > window.innerHeight) return;
      copy.setAttribute("aria-hidden", "true");
      Object.assign(copy.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", zIndex: "60", pointerEvents: "none", transformOrigin: "0 0" });
      document.body.append(copy);
      to.animate([{ opacity: 0 }, { opacity: 0 }], { duration: TIME });
      const trip = copy.animate([{ transform: `translate(${box.left - r.left}px, ${box.top - r.top}px) scale(${box.width / r.width})` }, { transform: "none" }], { duration: TIME, easing: "cubic-bezier(.35, .8, .2, 1)" });
      trip.onfinish = trip.oncancel = () => copy.remove();
    });
    return () => cancelAnimationFrame(raf);
  }, [path]);
  return null;
}
