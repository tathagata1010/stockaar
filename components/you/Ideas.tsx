"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { Faces } from "@/components/ui/Visuals";
import type { Facts, Lean } from "@/lib/taste";
import type { You } from "@/lib/you";
import { ideasOf } from "@/lib/you-made";
import { cn } from "@/lib/utils";

/** Tools with this person's own companies already in them. */
export function Ideas({ f, you, taste, className }: { f: Facts; you: You; taste: Lean[]; className?: string }) {
  const ideas = useMemo(() => ideasOf(f, you, taste), [f, you, taste]);
  if (ideas.length < 2) return null;
  return (
    <section aria-labelledby="ready" className={className}>
      <h2 id="ready" className="t-h2">Already set up for you</h2>
      <p className="mt-0.5 text-sm t-muted">Your companies, in the tools that suit them.</p>
      <ul className={cn("swipe mt-3 grid gap-3 sm:grid-cols-2", ideas.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        {ideas.map((x, i) => {
          const look = LOOKS[x.id];
          return (
            <li key={x.id} className="tile-in" style={{ ["--i" as string]: i * 1.5 }}>
              <Link href={x.href} style={{ ["--tint" as string]: `var(${look.tint})` }} className="card group flex h-full flex-col p-4">
                <span className="flex items-center justify-between gap-3"><span aria-hidden className="icon-tile"><look.icon className="h-5 w-5" /></span><Faces symbols={x.faces.slice(0, 4)} /></span>
                <span className="mt-3 block text-[15px] font-semibold leading-snug">{x.title}</span>
                <span className="mt-1 block text-sm leading-snug t-mid">{x.why}</span>
                <span className="mt-auto flex items-center gap-1 pt-3 text-sm font-medium">{look.name}<ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
