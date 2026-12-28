"use client";

import { useEffect, useRef, useState } from "react";
import { Play, X } from "lucide-react";
import { Film } from "@/components/film/Film";
import { prime, useVoiceChoice } from "@/components/film/voice";
import { storyOf, watched } from "@/components/film/story-client";
import { StockLogo } from "@/components/StockLogo";
import { cn } from "@/lib/utils";

/** The logo at the head of a stock page, in a ring until its story has been watched today. */
export function StoryRing({ symbol, name, line }: { symbol: string; name: string; /** What stands beside the logo. */ line: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false), [seen, setSeen] = useState(false);
  useEffect(() => setSeen(watched().includes(symbol)), [symbol]);
  const voice = useVoiceChoice();
  const show = () => { if (voice === "on") prime(); box.current?.showModal(); setOpen(true); };
  const shut = () => box.current?.close();
  // Asked for as the finger lands, so the first picture is usually there when the dialog is.
  const ready = () => void storyOf(symbol);
  return (
    <>
      <button type="button" onClick={show} onPointerDown={ready} aria-label={`Watch the story of ${name}`} className="relative shrink-0 rounded-2xl">
        <svg aria-hidden viewBox="0 0 52 52" className="h-[52px] w-[52px]"><rect x={1.5} y={1.5} width={49} height={49} rx={13} fill="none" strokeWidth={2.5} pathLength={1} strokeDasharray="1 0" className={cn(seen ? "stroke-border-strong" : "arc-in stroke-mark")} /></svg>
        <span data-hero-logo className="absolute inset-1.5"><StockLogo symbol={symbol} size="md" /></span>
        <span aria-hidden className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-brand text-brand-fg"><Play className="h-2.5 w-2.5 fill-current" /></span>
      </button>
      <div className="min-w-0 flex-1">
        {line}
        <button type="button" onClick={show} onPointerDown={ready} className="mt-0.5 text-left text-sm font-medium underline-offset-4 hover:underline">Watch its story<span className="max-[379px]:hidden"> in under a minute</span></button>
      </div>
      <dialog
        ref={box} aria-label={`The story of ${name}`}
        onClose={() => { setOpen(false); setSeen(watched().includes(symbol)); }}
        onClick={(e) => { if (e.target === e.currentTarget) shut(); }}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-card p-0 text-fg backdrop:bg-black/50 sm:m-auto sm:h-[min(780px,94dvh)] sm:w-[460px] sm:rounded-2xl"
      >
        {open && (
          <div className="sheet-in flex h-full flex-col p-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Film symbol={symbol} name={name} className="flex-1" tapped onAway={shut} onDown={shut} corner={<button type="button" onClick={shut} aria-label="Close" className="rounded-full p-2 t-muted hover:bg-bg-2 hover:text-fg"><X className="h-5 w-5" /></button>} next={{ label: "See the whole page", go: shut }} />
            <p className="mt-3 text-center text-xs t-muted">For informational purposes only. Not investment advice.</p>
          </div>
        )}
      </dialog>
    </>
  );
}
