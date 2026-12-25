"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { InstallCard } from "@/components/InstallCard";

/** Away for longer than this, the page is fetched again. */
const AWAY = 10 * 60_000;

/** What makes the site behave like an app on a phone. Once for the whole site, in app/layout.tsx. */
export function PhoneApp() {
  const router = useRouter();

  // An installed app stays in memory for days, and an iPhone gives it no way to reload.
  useEffect(() => {
    let left = 0;
    const turn = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left > AWAY) { left = 0; router.refresh(); }
    };
    document.addEventListener("visibilitychange", turn);
    return () => document.removeEventListener("visibilitychange", turn);
  }, [router]);

  // How much of the screen the keyboard covers, so that a list can end above it.
  useEffect(() => {
    const view = window.visualViewport, root = document.documentElement;
    if (!view) return;
    const measure = () => {
      const covered = view.scale > 1.02 ? 0 : root.clientHeight - view.height - view.offsetTop;
      if (covered > 80) root.style.setProperty("--keys", `${Math.round(covered)}px`); else root.style.removeProperty("--keys");
    };
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => { view.removeEventListener("resize", measure); view.removeEventListener("scroll", measure); };
  }, []);

  // Only answers when there is no internet (public/sw.js). It keeps no copies of pages or prices.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const start = () => void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") start(); else { window.addEventListener("load", start, { once: true }); return () => window.removeEventListener("load", start); }
  }, []);

  return <InstallCard />;
}
