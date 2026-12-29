"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { useDesk } from "@/components/desk/useDesk";
import { useLearntOnce } from "@/components/learner/store";
import { FEATURES, type FeatureId } from "@/lib/journeys";
import { habitsOf, momentOf } from "@/lib/learner";
import { favourites, readUsage } from "@/lib/usage";

/** Good morning, afternoon or evening, on India's clock. */
export function Greeting() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const hour = now === null ? 9 : (now / 3_600_000 + 5.5) % 24;
  return <p role="heading" aria-level={1}>{now === null ? "Welcome back" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}</p>;
}

/** What they usually open at this time of day, with what it says now. Left out when it is the tool shown below anyway. */
export function Habit() {
  const desk = useDesk(true), learnt = useLearntOnce(), [now, setNow] = useState<number | null>(null), [most, setMost] = useState<FeatureId | null>(null);
  useEffect(() => { setNow(Date.now()); setMost(favourites(readUsage())[0] ?? null); }, []);
  const id = learnt?.on && now !== null ? habitsOf(learnt, now, ["you", "today", "stock"]).find((h) => h.moment === momentOf(now))?.id : undefined;
  if (!id || id === most || !desk?.[id]) return null;
  return <p className="for-known mt-3 max-w-xl px-1 text-sm t-mid"><Link href={FEATURES.find((f) => f.id === id)!.href} className="font-medium text-fg underline underline-offset-4">{LOOKS[id].name}</Link>: {desk[id]!.says}</p>;
}

/** The tool someone uses most, one tap away, with what it says today. */
export function MyTool({ className }: { className?: string }) {
  const desk = useDesk(true), [id, setId] = useState<FeatureId | null>(null);
  useEffect(() => setId(favourites(readUsage())[0] ?? null), []);
  if (!id || !desk?.[id]) return <div className={`for-known h-[74px] rounded-lg ${desk === null ? "" : "shimmer"} ${className ?? ""}`} />;
  const look = LOOKS[id], feature = FEATURES.find((f) => f.id === id)!;
  return (
    <Link href={feature.href} style={{ ["--tint" as string]: `var(${look.tint})` }} className={`for-known card group flex max-w-xl items-center gap-3 p-4 ${className ?? ""}`}>
      <span aria-hidden className="icon-tile"><look.icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{look.name}<span className="ml-2 text-sm font-normal t-muted">your most used</span></span><span className="block truncate text-sm t-mid">{desk[id]!.says}</span></span>
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
