"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, ChevronUp, X } from "lucide-react";
import { DotsIcon } from "@/components/shell/BottomTabs";
import { openExplore } from "@/components/shell/open-sheet";
import type { StickySection } from "@/components/StickyScrollLayout";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { cn } from "@/lib/utils";

type Props = { sections: StickySection[]; at: number; seen: ReadonlySet<string>; go: (id: string) => void };
const tint = (s: StickySection) => ({ ["--tint" as string]: `var(${s.tint ?? "--brand"})` }) as CSSProperties;

/**
 * Phones: every section within reach of the thumb. The bar sits above the app's own tabs once
 * the row at the top has scrolled away: one back, one on, and all of them from the middle.
 */
export function SectionBar({ sections, at, seen, go, shown, actions }: Props & { shown: boolean; actions?: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), now = sections[at], before = sections[at - 1], next = sections[at + 1];
  const shut = () => box.current?.close();
  const swipe = useSwipe((way) => { if (way === "down") shut(); });
  const arrow = "flex h-12 w-12 shrink-0 items-center justify-center text-fg disabled:text-muted disabled:opacity-40";
  return (
    <>
      <nav
        aria-label="Sections of this page"
        data-pager={shown || undefined}
        className={cn("pager-bar fixed inset-x-0 bottom-14 z-30 flex border-t border-border bg-bg transition-[transform,visibility] duration-200 lg:hidden", !shown && "invisible translate-y-full")}
        style={{ marginBottom: "var(--safe-b)", paddingInline: "env(safe-area-inset-left) env(safe-area-inset-right)" }}
      >
        <button type="button" className={arrow} disabled={!before} onClick={() => before && go(before.id)} aria-label={before ? `Back to ${before.label}` : "No section before this one"}><ChevronLeft className="h-5 w-5" /></button>
        <button type="button" onClick={() => box.current?.showModal()} aria-haspopup="dialog" className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 border-x border-hairline px-2">
          <span className="min-w-0 text-left leading-tight">
            <span className="block truncate text-sm font-medium">{now.label}</span>
            <span className="block text-xs tabular-nums t-muted">{at + 1} of {sections.length}</span>
          </span>
          <ChevronUp aria-hidden className="h-4 w-4 shrink-0 t-muted" />
          <span className="sr-only">Choose a section</span>
        </button>
        <button type="button" className={arrow} disabled={!next} onClick={() => next && go(next.id)} aria-label={next ? `On to ${next.label}` : "This is the last section"}><ChevronRight className="h-5 w-5" /></button>
        <div className="flex shrink-0 border-l border-hairline">
          {actions}
          <button type="button" onClick={() => openExplore()} aria-haspopup="dialog" aria-label="Explore every tool" className={arrow}><DotsIcon className="h-[22px] w-[22px]" /></button>
        </div>
      </nav>
      <dialog
        ref={box}
        aria-label="Choose a section"
        onClick={(e) => { if (e.target === e.currentTarget) shut(); }}
        {...swipe}
        className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-2xl bg-card p-0 text-fg backdrop:bg-black/50 sheet-in"
      >
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <h2 className="t-h3">Go to</h2>
            <button type="button" onClick={shut} aria-label="Close" className="-mr-2 rounded-full p-2.5 t-muted"><X className="h-5 w-5" /></button>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {sections.map((s, i) => (
              <li key={s.id}>
                <button type="button" autoFocus={i === at} aria-current={i === at || undefined} onClick={() => { shut(); go(s.id); }} style={tint(s)} className={cn("card-link flex h-full min-h-16 w-full items-center gap-2.5 rounded-xl border p-2.5 text-left", i === at ? "border-mark" : "border-border")}>
                  {s.icon && <span aria-hidden className="icon-tile !h-8 !w-8 !rounded-lg">{s.icon}</span>}
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="flex items-center gap-1 text-sm font-medium">{s.label}{i !== at && seen.has(s.id) && <Check aria-label="Opened" className="h-3.5 w-3.5 shrink-0 t-muted" />}</span>
                    {s.hint ? <span className="mt-0.5 block text-xs t-muted">{s.hint}</span> : typeof s.badge === "number" && <span className="mt-0.5 block text-xs tabular-nums t-muted">{s.badge}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}

/** The end of a section: what follows it, and on a wider screen every other section, so nobody goes back up to choose. */
export function SectionEnd({ sections, at, seen, go, usual }: Props & { /** The section this person reads most, offered first from the overview. */ usual?: string }) {
  // After the last one, the first that has not been opened yet.
  const theirs = at === 0 && usual && !seen.has(usual) ? sections.find((s) => s.id === usual) : undefined, next = theirs ?? sections[at + 1] ?? sections.find((s, i) => i !== at && !seen.has(s.id));
  return (
    <nav aria-label="Where to go from here" className={cn("card mt-6 overflow-hidden lg:grid lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]", !next && "hidden lg:!block")}>
      {next && (
        <button type="button" onClick={() => go(next.id)} style={tint(next)} className="group flex w-full items-center gap-3 p-4 text-left active:bg-bg-2 [@media(hover:hover)]:hover:bg-bg-2">
          {next.icon && <span aria-hidden className="icon-tile">{next.icon}</span>}
          <span className="min-w-0 flex-1">
            <span className="block text-xs t-muted">{theirs ? "You read this most" : sections[at + 1] ? "Next" : "Not opened yet"}</span>
            <span className="block font-medium">{next.label}</span>
            {next.hint && <span className="block text-sm t-mid">{next.hint}</span>}
          </span>
          <ArrowRight aria-hidden className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
      )}
      <div className={cn("hidden flex-wrap content-center gap-2 p-4 lg:flex", next && "border-l border-hairline")}>
        {sections.map((s, i) => (
          <button key={s.id} type="button" className="pill" aria-current={i === at || undefined} onClick={() => go(s.id)}>
            {s.label}{i !== at && seen.has(s.id) && <Check aria-label="Opened" className="ml-1 h-3.5 w-3.5 t-muted" />}
          </button>
        ))}
      </div>
    </nav>
  );
}
