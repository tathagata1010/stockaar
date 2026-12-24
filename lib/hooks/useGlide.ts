"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Rows glide to their new places when a list is sorted or filtered, so the eye can follow a
 * company instead of finding it again. Put the ref on the list, `data-k` with a steady name on
 * each row, and pass whatever tells one order from another.
 */
export function useGlide<T extends HTMLElement>(order: string) {
  const list = useRef<T>(null), was = useRef<Map<string, number> | null>(null);
  useLayoutEffect(() => {
    const rows = [...(list.current?.children ?? [])] as HTMLElement[], now = new Map<string, number>();
    for (const row of rows) if (row.dataset.k) now.set(row.dataset.k, row.offsetTop);
    const before = was.current;
    was.current = now;
    if (!before?.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const row of rows) {
      const key = row.dataset.k, to = key && now.get(key), from = key && before.get(key);
      if (typeof to !== "number" || from === to) continue;
      if (typeof from === "number") row.animate([{ transform: `translateY(${from - to}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.35, .8, .2, 1)" });
      else row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    }
  }, [order]);
  return list;
}
