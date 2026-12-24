"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

let moved = false;

/**
 * The next page fades in. The first one does not, so nothing delays it. Only the opacity changes:
 * moving the page would drag along the bars that are fixed to the screen.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const path = usePathname(), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (moved && !matchMedia("(prefers-reduced-motion: reduce)").matches) box.current?.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
    moved = true;
  }, [path]);
  return <div ref={box}>{children}</div>;
}
