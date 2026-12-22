"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FEATURES, featureOf, type FeatureId } from "@/lib/journeys";

// Kept in this browser only. Each visit to a feature ticks it off.
const KEY = "stockaar:tried:v1";

const read = (): FeatureId[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/** "You've tried 4 of 13": a short meter and the untried features that fit this page best. */
export function ExploreProgress({ suggest = [] }: { suggest?: FeatureId[] }) {
  const path = usePathname();
  const [tried, setTried] = useState<FeatureId[] | null>(null);

  useEffect(() => {
    const now = new Set(read());
    const here = featureOf(path ?? "");
    if (here) now.add(here);
    localStorage.setItem(KEY, JSON.stringify([...now]));
    setTried([...now]);
  }, [path]);

  if (!tried) return null;
  const done = FEATURES.filter((f) => tried.includes(f.id)).length;
  if (done >= FEATURES.length) return null;
  // The ones that fit this page first, then the rest in the app's own order.
  const next = [...suggest, ...FEATURES.map((f) => f.id)]
    .filter((id, i, all) => all.indexOf(id) === i && !tried.includes(id))
    .slice(0, 4)
    .map((id) => FEATURES.find((f) => f.id === id)!);

  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-border px-4 py-3">
      <div className="min-w-[180px]">
        <div className="text-sm font-medium">You&apos;ve tried {done} of {FEATURES.length} research tools</div>
        <div className="mt-1.5 flex gap-0.5" aria-hidden>
          {FEATURES.map((f) => <span key={f.id} className={`h-1.5 flex-1 rounded-full ${tried.includes(f.id) ? "bg-brand" : "bg-bg-2"}`} />)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="t-muted">Try next:</span>
        {next.map((f) => (
          <Link key={f.id} href={f.href} className="rounded-md border border-border px-2.5 py-1 hover:bg-bg-2">{f.label}</Link>
        ))}
      </div>
    </div>
  );
}
