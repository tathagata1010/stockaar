"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AIBrief } from "@/components/AIBrief";
import { useSession } from "@/components/useSession";
import type { AIBrief as Brief } from "@/lib/ai-brief";

// The AI summary is for signed-in people, so it is fetched in the browser and the rest of
// the stock page can be cached for everyone. The main block and the side card share one
// request.
const requests = new Map<string, Promise<Brief | null>>();
function load(symbol: string, exchange: string): Promise<Brief | null> {
  const key = `${exchange}:${symbol}`;
  if (!requests.has(key)) {
    requests.set(key, fetch(`/api/ai/brief?symbol=${encodeURIComponent(symbol)}&exchange=${exchange}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j?.data ?? null) as Brief | null)
      .catch(() => null));
  }
  return requests.get(key)!;
}

function useBrief(symbol: string, exchange: string) {
  const { email, ready } = useSession();
  const allowed = !!email || process.env.NODE_ENV !== "production";
  const [brief, setBrief] = useState<Brief | null | undefined>(undefined);
  useEffect(() => {
    if (!ready || !allowed) return;
    let live = true;
    load(symbol, exchange).then((b) => live && setBrief(b));
    return () => { live = false; };
  }, [ready, allowed, symbol, exchange]);
  return { ready, allowed, brief };
}

/** The full summary in the page, or a sign-in prompt for visitors. */
export function AIBriefBlock({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const { ready, allowed, brief } = useBrief(symbol, exchange);
  if (!ready) return <div className="h-40 rounded-lg shimmer" />;
  if (!allowed) {
    return (
      <div className="card p-4 sm:p-5">
        <p className="t-body t-mid">The AI brief summarises recent news and the main positives and risks for {symbol}. It is free with an account.</p>
        <Link href={`/auth/login?next=${encodeURIComponent(`/stock/${symbol}`)}`} className="btn-brand mt-4 inline-flex">Sign in to read it</Link>
      </div>
    );
  }
  if (brief === undefined) return <div className="h-40 rounded-lg shimmer" />;
  return <AIBrief brief={brief} />;
}

/** A line of the summary in the side column, for signed-in people only. */
export function AIBriefTeaser({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const { allowed, brief } = useBrief(symbol, exchange);
  if (!allowed || brief === undefined) return null;
  const line = brief?.takeaway || brief?.summary || "";
  return (
    <a href="#ai-brief" className="card block p-4">
      <span className="flex items-center justify-between gap-2 text-sm font-semibold">AI summary{brief?.riskLevel && <span className="chip font-medium">{brief.riskLevel} risk</span>}</span>
      <span className="mt-1.5 line-clamp-3 text-xs leading-snug t-mid">{line || "Not written yet for this stock."}</span>
      {line && <span className="mt-2 block text-xs underline underline-offset-4">Read the rest</span>}
    </a>
  );
}
