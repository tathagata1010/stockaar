"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { InstallCard } from "@/components/InstallCard";
import { featureOf } from "@/lib/journeys";
import { opened, spent } from "@/lib/usage";

const TICK = 5;
/** Without a touch, key or scroll for this long, someone has probably walked away. */
const IDLE = 60_000;

/** Counts the seconds a tool is in front of someone, in this browser only. */
export function UseTracker() {
  const path = usePathname() ?? "";
  useEffect(() => {
    opened(path);
    const feature = featureOf(path);
    if (!feature) return;
    let last = Date.now(), held = 0;
    const touch = () => { last = Date.now(); };
    const save = () => { if (held) { spent(feature, held); held = 0; } };
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - last < IDLE) held += TICK;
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
  return <InstallCard path={path} />;
}
