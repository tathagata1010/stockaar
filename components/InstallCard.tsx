"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Copy, X } from "lucide-react";
import { InstallFilm } from "@/components/InstallFilm";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { AFTER_GOOD, barOf, chromeLink, cornerOf, GOOD, isBusyPlace, isDue, NONE, phoneOf, readFirst, stepsFor, type Phone, type Shown } from "@/lib/install";
import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { /** Kept by the script in app/layout.tsx, which runs before React does. */ __install?: Prompt } }

const KEY = "stockaar:install:v2", VISIT = "stockaar:visit-pages";
const read = (): Shown => { try { return { ...NONE, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return NONE; } };
const keep = (v: Partial<Shown>) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* storage is off */ } };
export const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
/** Opens the way to install at once. For a button in a menu. */
export const askToInstall = () => window.dispatchEvent(new Event("stockaar:install"));

// eslint-disable-next-line @next/next/no-img-element
const AppIcon = ({ className }: { className: string }) => <img src="/icon-192.png" alt="" width={56} height={56} className={className} />;

/**
 * Offers the app where it can be added, once someone has read for a while and has just stopped
 * scrolling. How often is in lib/install.ts. It asks and never blocks: the page stays usable.
 */
export function InstallCard() {
  const path = usePathname() ?? "/";
  const [phone, setPhone] = useState<Phone | null>(null), [open, setOpen] = useState(false), [steps, setSteps] = useState(false), [copied, setCopied] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null), glad = useRef(0), list = useRef(false), [liked, setLiked] = useState(false), [at, setAt] = useState(0);

  useEffect(() => {
    const on = (e: Event) => { glad.current = Date.now(); list.current = (e as CustomEvent).detail === true; };
    window.addEventListener(GOOD, on);
    return () => window.removeEventListener(GOOD, on);
  }, []);
  useEffect(() => {
    setOpen(false);
    if (isInstalled()) return;
    const on = phoneOf(navigator.userAgent, navigator.maxTouchPoints), small = on.os !== null;
    setPhone(on);
    keep({ pages: read().pages + 1 });
    let visit = 1;
    try { visit = Number(sessionStorage.getItem(VISIT) ?? 0) + 1; sessionStorage.setItem(VISIT, String(visit)); } catch { /* storage is off */ }
    if (isBusyPlace(path) || !isDue(read(), Date.now(), small)) return;
    const came = Date.now();
    let moved = came;
    const move = () => { moved = Date.now(); };
    const kinds = ["scroll", "touchstart", "pointerdown", "keydown"] as const;
    kinds.forEach((k) => window.addEventListener(k, move, { passive: true, capture: true }));
    const timer = setInterval(() => {
      const now = Date.now(), at = document.activeElement;
      // Somebody who has just begun to follow a company has a reason to come back.
      const pleased = now - glad.current < 5 * 60_000;
      if ((pleased ? now - glad.current < AFTER_GOOD : now - came < readFirst(visit)) || now - moved < 1_200 || document.visibilityState !== "visible") return;
      // Not over a menu, a sheet, a search or a half-typed word.
      if (document.querySelector("dialog[open], [role=dialog], [role=combobox][aria-expanded=true]") || at?.matches("input, textarea, select")) return;
      // Android tells us when it can be installed. Without that it may be there already.
      if (!window.__install && on.os !== "ios" && !(on.os === "android" && on.inside)) return;
      const s = read();
      keep({ times: s.times + 1, last: now });
      setLiked(pleased && list.current);
      setOpen(true);
      clearInterval(timer);
    }, 400);
    return () => { clearInterval(timer); kinds.forEach((k) => window.removeEventListener(k, move, { capture: true })); };
  }, [path]);

  const install = useCallback(async () => {
    const ask = window.__install;
    if (!ask) { setOpen(false); setSteps(true); return; }
    // The browser lets each one be used once, and sends another later.
    window.__install = undefined;
    setOpen(false);
    await ask.prompt();
    if ((await ask.userChoice).outcome === "accepted") keep({ done: Date.now() });
  }, []);
  useEffect(() => {
    const ask = () => { setPhone(phoneOf(navigator.userAgent, navigator.maxTouchPoints)); void install(); };
    const done = () => { keep({ done: Date.now() }); setOpen(false); setSteps(false); };
    window.addEventListener("stockaar:install", ask);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("stockaar:install", ask); window.removeEventListener("appinstalled", done); };
  }, [install]);
  useEffect(() => { if (steps) { setAt(0); sheet.current?.showModal(); } }, [steps]);
  // The three steps play one after another, and again, until somebody has seen enough.
  useEffect(() => {
    if (!steps) return;
    const t = setTimeout(() => setAt((i) => (i + 1) % 3), at === 2 ? 3_200 : 2_600);
    return () => clearTimeout(t);
  }, [steps, at]);

  const shut = () => sheet.current?.close();
  const swipeCard = useSwipe((way) => { if (way === "down") setOpen(false); }), swipeSheet = useSwipe((way) => { if (way === "down") shut(); });
  if (!phone) return null;
  const ready = typeof window !== "undefined" && !!window.__install, chrome = phone.os === "android" && phone.inside && !ready;
  const bar = barOf(navigator.userAgent), corner = phone.os === "ios" && !phone.inside ? cornerOf(bar) : null;
  return (
    <>
      {open && (
        <aside aria-label="Install the app" {...swipeCard} className="above-bar toast-in card !border-border-strong fixed inset-x-3 z-[35] mx-auto max-w-md overflow-hidden p-4 shadow-pop lg:inset-x-auto lg:left-6 lg:max-w-sm">
          {/* The row of apps on somebody's own phone, with one place free. */}
          <div aria-hidden className="mb-3.5 flex items-start justify-center gap-4">
            {[0, 1, 2, 3].map((i) => <span key={i} className="flex w-14 flex-col items-center gap-1.5">{i === 2 ? <><span className="relative h-14 w-14 rounded-2xl border border-dashed border-border-strong"><AppIcon className="drop-in absolute -inset-px h-14 w-14 max-w-none rounded-2xl" /></span><span className="text-[11px] leading-none">{APP_NAME}</span></> : <><span className="h-14 w-14 rounded-2xl bg-bg-2" /><span className="h-1.5 w-9 rounded-full bg-bg-2" /></>}</span>)}
          </div>
          <p className="text-center text-lg font-semibold leading-snug tracking-tight">{liked ? "Keep your list one tap away" : phone.os ? "Put it on your home screen" : `Keep ${APP_NAME} on your computer`}</p>
          <p className="mt-0.5 text-center text-sm leading-snug t-mid">Full screen, one tap, no app store.</p>
          <div className="mt-3.5 flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost !min-h-12 flex-1">Not now</button>
            {chrome ? <a href={chromeLink(window.location.href)} onClick={() => setOpen(false)} className="btn-brand !min-h-12 flex-[2]">Open in Chrome to add it</a>
              : <button type="button" onClick={() => void install()} className="btn-brand !min-h-12 flex-[2]">{ready ? "Add it" : "Show me how"}</button>}
          </div>
        </aside>
      )}
      {steps && (
        <dialog ref={sheet} aria-label={`How to add ${APP_NAME}`} onClose={() => { setSteps(false); setCopied(false); }} onClick={(e) => { if (e.target === e.currentTarget) shut(); }} {...swipeSheet}
          className={cn("sheet-in m-0 max-h-[94dvh] w-full max-w-none bg-card p-0 text-fg backdrop:bg-black/50 sm:m-auto sm:max-w-md sm:rounded-2xl", corner === "top" ? "mb-auto rounded-b-2xl" : "mt-auto rounded-t-2xl")}>
          <div className={cn("p-5", corner === "right" || corner === "middle" ? "pb-3" : "pb-[max(1.25rem,env(safe-area-inset-bottom))]")}>
            {corner === "top" && <p className="here -mt-2 mb-1 flex items-center justify-end gap-1.5 text-sm font-medium"><span>Share is up here</span><ArrowUp aria-hidden className="h-5 w-5 text-mark" /></p>}
            <div className="flex items-center justify-between"><h2 className="t-h2">Three taps, and it is there</h2><button type="button" onClick={shut} aria-label="Close" className="-mr-2 rounded-full p-3 t-muted"><X className="h-5 w-5" /></button></div>
            <div className="mt-2"><InstallFilm at={at} phone={phone} bar={bar} /></div>
            <ol className="mt-4 space-y-1">
              {stepsFor(phone, bar).map((s, i) => (
                <li key={s.do}>
                  <button type="button" onClick={() => setAt(i)} aria-current={at === i ? "step" : undefined} className="flex w-full items-start gap-3 rounded-lg py-1.5 text-left">
                    <span aria-hidden className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors duration-300", at === i ? "bg-brand text-brand-fg" : "bg-bg-2 text-text-mid")}>{i + 1}</span>
                    <span className="min-w-0"><span className="block font-medium leading-snug">{s.do}</span><span className="mt-0.5 block text-sm leading-snug t-mid">{s.more}</span></span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              {phone.inside && <button type="button" onClick={() => { void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true)).catch(() => {}); }} className="btn-brand !min-h-11 flex-1">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy link"}</button>}
              <button type="button" onClick={shut} className={`${phone.inside ? "btn-ghost" : "btn-brand"} !min-h-11 flex-1`}>{corner ? "Got it, close this" : "Got it"}</button>
              {!phone.inside && <button type="button" onClick={() => { keep({ done: Date.now() }); shut(); }} className="btn-ghost !min-h-11">I have added it</button>}
            </div>
            {(corner === "right" || corner === "middle") && <p className={cn("here mt-3 flex items-center gap-1.5 text-sm font-medium", corner === "right" ? "justify-end" : "justify-center")}><span>{corner === "right" ? "••• is down here" : "Share is down here"}</span><ArrowDown aria-hidden className="h-5 w-5 text-mark" /></p>}
          </div>
        </dialog>
      )}
    </>
  );
}
