"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { InstallCard } from "@/components/InstallCard";
import { PullDots } from "@/components/PullDots";
import { Toaster } from "@/components/Toaster";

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

  // What was chosen in a row that is swiped moves to its middle, so that its neighbours can be seen.
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const one = (e.target as Element | null)?.closest?.<HTMLElement>(".rail > *"), rail = one?.parentElement;
      if (one && rail && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: one.offsetLeft - rail.offsetLeft - (rail.clientWidth - one.offsetWidth) / 2, behavior: "smooth" });
    };
    document.addEventListener("click", on);
    return () => document.removeEventListener("click", on);
  }, []);

  // Only answers when there is no internet (public/sw.js). It keeps no copies of pages or prices.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const start = () => void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") start(); else { window.addEventListener("load", start, { once: true }); return () => window.removeEventListener("load", start); }
  }, []);

  return <><InstallCard /><Toaster /><PullDots /></>;
}
