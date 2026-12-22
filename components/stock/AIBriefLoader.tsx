"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AIBrief } from "@/components/AIBrief";
import { useSession } from "@/components/useSession";
import type { AIBrief as Brief } from "@/lib/ai-brief";
import { cn } from "@/lib/utils";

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
      <div className="surface p-6">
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
    <a href="#ai-brief" className="surface group relative block overflow-hidden p-3.5 shadow-soft">
      <div className="mb-2 text-sm font-semibold text-fg group-hover:underline">AI summary</div>
      {line ? (
        <>
          <p className="line-clamp-3 text-xs leading-snug text-fg">{line}</p>
          {brief?.riskLevel && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
              <span>Risk</span>
              <span className={cn("chip text-[11px]", brief.riskLevel === "Low" && "chip-accent", brief.riskLevel === "Medium" && "chip-warning", brief.riskLevel === "High" && "chip-danger")}>{brief.riskLevel}</span>
              {brief.horizon && <span className="chip text-[11px]">{brief.horizon}-term</span>}
            </div>
          )}
          <div className="mt-2 text-[11px] font-semibold text-brand">Read full brief →</div>
        </>
      ) : (
        <div className="text-xs text-muted">AI Brief not generated yet.</div>
      )}
    </a>
  );
}
