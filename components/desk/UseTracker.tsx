"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { learn } from "@/components/learner/store";
import { change } from "@/components/you/store";
import { featureOf } from "@/lib/journeys";
import { COUNTS, moved, note } from "@/lib/learner";
import { opened, spent } from "@/lib/usage";
import { noteTime, noteTool } from "@/lib/you";

const TICK = 5;
/** Without a touch, key or scroll for this long, someone has probably walked away. */
const IDLE = 60_000;

/** Counts the seconds a tool is in front of someone, and on a company's page which section, in this browser only. */
export function UseTracker() {
  const path = usePathname() ?? "";
  useEffect(() => {
    opened(path);
    const feature = featureOf(path);
    if (!feature) return;
    change((y) => noteTool(y, feature, Date.now()));
    learn((l) => moved(l, feature, Date.now()));
    // Staying counts too, up to five minutes a visit.
    let left = 5;
    const company = path.startsWith("/stock/") ? decodeURIComponent(path.slice(7)).toUpperCase() : null, parts = new Map<string, number>();
    let last = Date.now(), held = 0;
    const touch = () => { last = Date.now(); };
    const save = () => {
      if (!held) return;
      spent(feature, held);
      const minutes = Math.min(left, held / 60);
      left -= minutes; held = 0;
      learn((l) => note(l, feature, minutes * COUNTS.minute, Date.now()));
      if (company) change((y) => [...parts].reduce((all, [part, s]) => noteTime(all, company, part || null, s), y));
      parts.clear();
    };
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - last < IDLE) {
        held += TICK;
        const part = company ? document.querySelector<HTMLElement>('[data-tab][aria-selected="true"]')?.dataset.tab ?? "" : "";
        parts.set(part, (parts.get(part) ?? 0) + TICK);
      }
      if (held >= 15) save();
    }, TICK * 1000);
    const events = ["pointerdown", "pointermove", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", save);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
      document.removeEventListener("visibilitychange", save);
      save();
    };
  }, [path]);
  return null;
}
