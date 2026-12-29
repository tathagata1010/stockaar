"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Check, Info, X, XCircle } from "lucide-react";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { subscribeToast, type Toast, type ToastTone } from "@/lib/toast";

/** The colour says how it went: marigold for something kept, amber and red for trouble. */
const TONE: Record<ToastTone, { icon: typeof Info; tint: string }> = {
  default: { icon: Info, tint: "--brand" },
  success: { icon: Check, tint: "--mark" },
  info: { icon: Info, tint: "--brand" },
  warn: { icon: AlertTriangle, tint: "--warning" },
  danger: { icon: XCircle, tint: "--danger" },
};

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const drop = (id: string) => setToasts((prev) => prev.filter((x) => x.id !== id));

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const unsub = subscribeToast((t) => {
      // One at a time on a phone: the newest is the one that matters.
      setToasts((prev) => [...(window.innerWidth < 640 ? [] : prev), t]);
      const tm = setTimeout(() => {
        drop(t.id);
        timers.delete(tm);
      }, t.durationMs);
      timers.add(tm);
    });
    return () => {
      unsub();
      for (const tm of timers) clearTimeout(tm);
      timers.clear();
    };
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none above-bar fixed inset-x-3 z-[100] flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-full sm:max-w-sm">
      {toasts.map((t) => <One key={t.id} t={t} onDrop={() => drop(t.id)} />)}
    </div>
  );
}

function One({ t, onDrop }: { t: Toast; onDrop: () => void }) {
  const { icon: Icon, tint } = TONE[t.tone], swipe = useSwipe(() => onDrop());
  return (
    <div role="status" {...swipe} style={{ ["--tint" as string]: `var(${tint})` }} className="toast-in card !border-border-strong pointer-events-auto flex min-h-14 items-center gap-3 p-2.5 pr-1 shadow-pop">
      <span aria-hidden className="icon-tile !h-9 !w-9 !rounded-full"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug">{t.title}</p>
        {t.description && <p className="text-xs leading-snug t-muted">{t.description}</p>}
      </div>
      {t.action && ("href" in t.action
        ? <Link href={t.action.href} onClick={onDrop} className="btn-ghost !min-h-10 shrink-0">{t.action.label}</Link>
        : <button type="button" onClick={() => { if (t.action && "run" in t.action) t.action.run(); onDrop(); }} className="btn-ghost !min-h-10 shrink-0">{t.action.label}</button>)}
      <button type="button" onClick={onDrop} aria-label="Dismiss" className="grid h-10 w-9 shrink-0 place-items-center rounded-md text-muted hover:text-fg"><X className="h-4 w-4" /></button>
    </div>
  );
}
