"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Copy, Ellipsis, ExternalLink, Share, SquarePlus, X } from "lucide-react";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { chromeLink, isBusyPlace, isDue, NONE, phoneOf, readFirst, stepsFor, type Phone, type Shown, type Step } from "@/lib/install";
import { APP_NAME } from "@/lib/constants";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { /** Kept by the script in app/layout.tsx, which runs before React does. */ __install?: Prompt } }

const KEY = "stockaar:install:v2", VISIT = "stockaar:visit-pages";
const read = (): Shown => { try { return { ...NONE, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return NONE; } };
const keep = (v: Partial<Shown>) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* storage is off */ } };
export const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
/** Opens the way to install at once. For a button in a menu. */
export const askToInstall = () => window.dispatchEvent(new Event("stockaar:install"));

const ICON: Record<Exclude<Step["icon"], "app">, typeof Share> = { share: Share, add: SquarePlus, dots: Ellipsis, out: ExternalLink };
// eslint-disable-next-line @next/next/no-img-element
const AppIcon = ({ className }: { className: string }) => <img src="/icon-192.png" alt="" width={56} height={56} className={className} />;

/**
 * Offers the app where it can be added, once someone has read for a while and has just stopped
 * scrolling. How often is in lib/install.ts. It asks and never blocks: the page stays usable.
 */
export function InstallCard() {
  const path = usePathname() ?? "/";
  const [phone, setPhone] = useState<Phone | null>(null), [open, setOpen] = useState(false), [steps, setSteps] = useState(false), [copied, setCopied] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);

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
      if (now - came < readFirst(visit) || now - moved < 1_200 || document.visibilityState !== "visible") return;
      // Not over a menu, a sheet, a search or a half-typed word.
      if (document.querySelector("dialog[open], [role=dialog], [role=combobox][aria-expanded=true]") || at?.matches("input, textarea, select")) return;
      // Android tells us when it can be installed. Without that it may be there already.
      if (!window.__install && on.os !== "ios" && !(on.os === "android" && on.inside)) return;
      const s = read();
      keep({ times: s.times + 1, last: now });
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
  useEffect(() => { if (steps) sheet.current?.showModal(); }, [steps]);

  const shut = () => sheet.current?.close();
  const swipeCard = useSwipe((way) => { if (way === "down") setOpen(false); }), swipeSheet = useSwipe((way) => { if (way === "down") shut(); });
  if (!phone) return null;
  const ready = typeof window !== "undefined" && !!window.__install, chrome = phone.os === "android" && phone.inside && !ready;
  return (
    <>
      {open && (
        <aside aria-label="Install the app" {...swipeCard} className="above-bar sheet-in card !border-border-strong fixed inset-x-3 z-[35] mx-auto max-w-md p-4 shadow-pop lg:inset-x-auto lg:left-6 lg:max-w-sm">
          <div className="flex items-center gap-3.5">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-dashed border-border-strong"><AppIcon className="drop-in h-14 w-14 rounded-2xl" /></span>
            <div className="min-w-0">
              <p className="font-semibold leading-snug">Keep {APP_NAME} on your {phone.os ? "phone" : "computer"}</p>
              <p className="mt-0.5 text-sm leading-snug t-mid">Opens full screen in one tap. Free, with no app store.</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            {chrome ? <a href={chromeLink(window.location.href)} onClick={() => setOpen(false)} className="btn-brand !min-h-11 flex-1">Open in Chrome to add it</a>
              : <button type="button" onClick={() => void install()} className="btn-brand !min-h-11 flex-1">{ready ? "Install" : "Show me how"}</button>}
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost !min-h-11">Not now</button>
          </div>
        </aside>
      )}
      {steps && (
        <dialog ref={sheet} aria-label={`How to add ${APP_NAME}`} onClose={() => { setSteps(false); setCopied(false); }} onClick={(e) => { if (e.target === e.currentTarget) shut(); }} {...swipeSheet}
          className="sheet-in m-0 mt-auto max-h-[90dvh] w-full max-w-none rounded-t-2xl bg-card p-0 text-fg backdrop:bg-black/50 sm:m-auto sm:max-w-md sm:rounded-2xl">
          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between"><h2 className="t-h3">Add {APP_NAME} in three taps</h2><button type="button" onClick={shut} aria-label="Close" className="-mr-2 rounded-full p-3 t-muted"><X className="h-5 w-5" /></button></div>
            <ol className="mt-3 space-y-4">
              {stepsFor(phone).map((s, i) => { const Icon = s.icon === "app" ? null : ICON[s.icon]; return (
                <li key={s.do} className="arrive flex items-center gap-3.5" style={{ animationDelay: `${120 + i * 160}ms` }}>
                  <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-bg-2">{Icon ? <Icon className="h-6 w-6" /> : <AppIcon className="h-12 w-12 rounded-xl" />}</span>
                  <span className="min-w-0"><span className="block font-medium leading-snug">{s.do}</span><span className="mt-0.5 block text-sm leading-snug t-mid">{s.more}</span></span>
                </li>
              ); })}
            </ol>
            <div className="mt-6 flex flex-wrap gap-2">
              {phone.inside && <button type="button" onClick={() => { void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true)).catch(() => {}); }} className="btn-brand !min-h-11 flex-1">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy the link"}</button>}
              <button type="button" onClick={shut} className={`${phone.inside ? "btn-ghost" : "btn-brand"} !min-h-11 flex-1`}>Got it</button>
              <button type="button" onClick={() => { keep({ done: Date.now() }); shut(); }} className="btn-ghost !min-h-11">I have added it</button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
