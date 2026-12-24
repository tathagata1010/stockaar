"use client";

import { useEffect, useState } from "react";
import { LayoutDashboard, Share, Smartphone, X, Zap } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "stockaar:install:v1";
/** Pages opened before the card is offered: someone who has looked around, not a first glance. */
const AFTER = 6;
const read = (): { pages: number; no: number } => { try { return { pages: 0, no: 0, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { pages: 0, no: 0 }; } };
const keep = (v: { pages: number; no: number }) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is off */ } };

const WHY = [
  { icon: Zap, text: "Opens from your home screen, full screen" },
  { icon: Smartphone, text: "No app store, and almost no space used" },
  { icon: LayoutDashboard, text: "Your desk and recent stocks are ready when it opens" },
];

/** Offers the installed app to people who keep coming back. Said no once, it stays away for two months. */
export function InstallCard({ path }: { path: string }) {
  const [ask, setAsk] = useState<Prompt | null>(null);
  const [due, setDue] = useState(false);
  const [apple, setApple] = useState(false);

  useEffect(() => {
    const had = read(), now = { ...had, pages: had.pages + 1 };
    keep(now);
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setDue(!installed && now.pages > AFTER && Date.now() - now.no > 60 * 86_400_000);
    setApple(/iphone|ipad|ipod/i.test(navigator.userAgent));
  }, [path]);

  useEffect(() => {
    const hold = (e: Event) => { e.preventDefault(); setAsk(e as Prompt); };
    const done = () => setDue(false);
    window.addEventListener("beforeinstallprompt", hold);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", hold); window.removeEventListener("appinstalled", done); };
  }, []);

  if (!due || (!ask && !apple)) return null;
  const no = () => { keep({ ...read(), no: Date.now() }); setDue(false); };
  return (
    <aside aria-label="Install the app" className="fixed inset-x-3 bottom-20 z-30 mx-auto max-w-sm card p-5 shadow-pop lg:inset-x-auto lg:bottom-6 lg:left-6">
      <button type="button" onClick={no} aria-label="Not now" className="absolute right-3 top-3 rounded-full p-2 t-muted hover:bg-bg-2 hover:text-fg"><X className="h-4 w-4" /></button>
      <Wordmark />
      <p className="mt-1 text-sm t-mid">Keep it one tap away. It is free.</p>
      <ul className="mt-4 space-y-2.5 text-sm">{WHY.map((w) => <li key={w.text} className="flex items-center gap-3"><w.icon aria-hidden className="h-4 w-4 shrink-0 text-mark" />{w.text}</li>)}</ul>
      {ask ? (
        <button type="button" className="btn-brand mt-5 w-full !min-h-11" onClick={async () => { await ask.prompt(); const { outcome } = await ask.userChoice; setAsk(null); if (outcome !== "accepted") no(); else setDue(false); }}>Install the app</button>
      ) : (
        <p className="mt-5 flex items-center gap-2 rounded-lg bg-bg-2 p-3 text-sm"><Share aria-hidden className="h-4 w-4 shrink-0" />Tap Share in Safari, then “Add to Home Screen”.</p>
      )}
    </aside>
  );
}
