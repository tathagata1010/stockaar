"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Rows glide to their new places when a list is sorted or filtered, so the eye can follow a
 * company instead of finding it again. Put the ref on the list, `data-k` with a steady name on
 * each row, and pass whatever tells one order from another.
 */
export function useGlide<T extends HTMLElement>(order: string) {
  const list = useRef<T>(null), was = useRef<Map<string, [x: number, y: number]> | null>(null);
  useLayoutEffect(() => {
    const rows = [...(list.current?.children ?? [])] as HTMLElement[], now = new Map<string, [number, number]>();
    for (const row of rows) if (row.dataset.k) now.set(row.dataset.k, [row.offsetLeft, row.offsetTop]);
    const before = was.current;
    was.current = now;
    if (!before?.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const row of rows) {
      const key = row.dataset.k, to = key && now.get(key), from = key && before.get(key);
      if (!to || (from && from[0] === to[0] && from[1] === to[1])) continue;
      if (from) row.animate([{ transform: `translate(${from[0] - to[0]}px, ${from[1] - to[1]}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.35, .8, .2, 1)" });
      else row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    }
  }, [order]);
  return list;
}
