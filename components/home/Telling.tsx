"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Share2 } from "lucide-react";
import { Count } from "@/components/home/MarketField";
import { Send } from "@/components/share/Send";
import { hear, type Showing } from "@/lib/ask-event";

/** One answer in words. `says` follows the count, `finding` is what a reader would not have guessed, and `more` is one thing further. */
export type Answer = { id: string; n: number; says: string; finding: string; more: string; href?: string };

/**
 * What the picture beside it is showing, in large words. The first answer is on the page before anything moves;
 * after that the words follow the dots. All of them are laid in one place, so the page below never jumps.
 */
export function Telling({ answers }: { answers: Answer[] }) {
  const [now, setNow] = useState<(Showing & { from: number; turn: number }) | null>(null);
  useEffect(() => hear("stockaar:showing", (d) => setNow((was) => ({ ...d, from: was?.n ?? answers[0].n, turn: (was?.turn ?? 0) + 1 }))), [answers]);
  const own: Answer[] = now?.id === "own" ? [{ id: "own", n: now.n, says: now.n === 1 ? "company fits your question." : "companies fit your question.", finding: now.n > 1 ? `${now.rose || "None"} rose in the latest session.` : "", more: "" }] : [];
  const on = now ? now.id : answers[0].id;
  return (
    <div className="tells">
      {[...answers, ...own].map((a) => {
        const here = a.id === on;
        return (
          <div key={a.id} data-on={here ? "" : undefined} className="tell">
            <p className="tell-say">
              {here && now ? <Count key={`n${now.turn}`} from={now.from} to={a.n} /> : a.n} {a.says} {a.finding && <span key={`f${here && now ? now.turn : 0}`} className={here && now ? "tell-find is-new" : "tell-find"}>{a.finding}</span>}
            </p>
            {(a.more || a.href) && <p className="mt-3 max-w-lg text-sm leading-relaxed t-mid sm:text-base">{a.more}</p>}
            {a.id !== "own" && <div className="mt-1 flex flex-wrap items-center gap-x-5">{a.href && <Link href={a.href} prefetch={false} className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold sm:text-base">See all {a.n}, and the rule<ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>}<Send of={a.href ?? "/dashboard"} title={`${a.n} ${a.says} ${a.finding}`} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium t-mid hover:text-fg sm:text-base"><Share2 aria-hidden className="h-4 w-4" /> Send this</Send></div>}
          </div>
        );
      })}
      {/* Spoken only for an answer someone asked for, never while the picture plays by itself. */}
      <p aria-live="polite" className="sr-only">{now && !now.playing ? [...answers, ...own].filter((a) => a.id === on).map((a) => `${a.n} ${a.says} ${a.finding}`).join() : ""}</p>
    </div>
  );
}
