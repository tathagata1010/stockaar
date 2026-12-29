"use client";

import { useEffect, useMemo, useState } from "react";
import { hasAny, useSaved } from "@/components/holdings/store";
import { factsNow, loadFacts, useYou } from "@/components/you/store";
import type { Saved } from "@/lib/holdings/types";
import { leansOf, NEEDED, tasteOf, type Facts, type Lean } from "@/lib/taste";
import { againstOf, likedOf, type You } from "@/lib/you";

export function symbolsIn(saved: Saved | null): string[] {
  if (!hasAny(saved) || saved.sample) return [];
  const q = new Map(saved.held.map((h) => [h.s, h.q]));
  if (!q.size) for (const t of saved.trades) q.set(t.s, (q.get(t.s) ?? 0) + (t.buy ? t.q : -t.q));
  return [...q].filter(([, n]) => n > 0).map(([s]) => s);
}

export type Taste = { you: You; held: string[]; /** Companies counted. */ count: number; /** Undefined while they load, null when they could not. */ f: Facts | null | undefined; leans: Lean[]; taste: Lean[]; again: () => void };

/** What this person looks for. Null until the browser has been asked. The shared file is fetched once enough is known, or at once with `always`. */
export function useTaste(always = false): Taste | null {
  const you = useYou(), saved = useSaved(), [f, setF] = useState<Facts | null | undefined>(() => factsNow() ?? undefined);
  const held = useMemo(() => symbolsIn(saved), [saved]), liked = useMemo(() => (you ? likedOf(you, held, Date.now()) : []), [you, held]), on = always || liked.length >= NEEDED;
  const again = useMemo(() => () => { setF(undefined); void loadFacts().then(setF); }, []);
  useEffect(() => { if (on && !factsNow()) again(); else if (on) setF(factsNow()); }, [on, again]);
  const leans = useMemo(() => (f && you && liked.length >= NEEDED ? leansOf(f, liked, againstOf(you)) : []), [f, you, liked]);
  const taste = useMemo(() => (you ? tasteOf(leans, you.on, you.off) : []), [leans, you]);
  return you && { you, held, count: liked.length, f: on ? f : undefined, leans, taste, again };
}
