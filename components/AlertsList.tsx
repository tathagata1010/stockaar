"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Pause, Play, Trash2, Target, TrendingUp, Volume2, Newspaper, FileText, Circle } from "lucide-react";
import { formatINR, cn } from "@/lib/utils";
import type { Triggers, TriggerKind } from "@/lib/alerts/schema";

type Alert = {
  id: string;
  symbol: string;
  exchange: "NSE" | "BSE";
  label: string | null;
  triggers: Triggers;
  status: "active" | "paused";
  last_notified_at: string | null;
  created_at: string;
};

const KIND_META: Record<TriggerKind, { icon: typeof Target; tone: string }> = {
  price: { icon: Target, tone: "bg-d1/10 text-d1" },
  move: { icon: TrendingUp, tone: "bg-d3/10 text-d3" },
  volume: { icon: Volume2, tone: "bg-d4/10 text-d4" },
  news: { icon: Newspaper, tone: "bg-d2/10 text-d2" },
  filing: { icon: FileText, tone: "bg-d1/10 text-d1" },
};

function triggerLabel(kind: TriggerKind, t: Triggers): string {
  if (kind === "price" && t.price) return `${t.price.condition === "above" ? "≥" : "≤"} ${formatINR(t.price.target)}`;
  if (kind === "move" && t.move) return `±${t.move.pctAbs}%`;
  if (kind === "volume" && t.volume) return `${t.volume.multiple}times the usual volume`;
  if (kind === "news") return "News that matters";
  if (kind === "filing") return "Filings";
  return "";
}

function timeAgo(iso: string | null): string | null {
  if (!iso) return null;
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 0) return null;
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function AlertsList({ alerts }: { alerts: Alert[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function remove(id: string) {
    setBusyId(id);
    const res = await fetch(`/api/alerts/${id}`, { method: "DELETE" });
    setBusyId(null);
    if (res.ok) startTransition(() => router.refresh());
  }

  async function toggleStatus(a: Alert) {
    setBusyId(a.id);
    const next = a.status === "active" ? "paused" : "active";
    const res = await fetch(`/api/alerts/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    setBusyId(null);
    if (res.ok) startTransition(() => router.refresh());
  }

  if (alerts.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold">No alerts yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm t-mid">Choose a stock above. We will email you when it reaches your price, moves sharply or files something that matters.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {alerts.map((a) => {
        const kinds = (Object.keys(a.triggers) as TriggerKind[]).filter((k) => a.triggers[k]);
        const lastFired = timeAgo(a.last_notified_at);
        const paused = a.status === "paused";
        const busy = busyId === a.id;

        return (
          <div
            key={a.id}
            className={cn(
              "card p-4",
              paused && "opacity-70",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link href={`/stock/${a.symbol}`} className="font-semibold hover:text-brand">
                    {a.symbol}
                  </Link>
                  <span className="t-label">{a.exchange}</span>
                  {paused && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-bg/40 px-1.5 py-0.5 t-label t-muted">
                      Paused
                    </span>
                  )}
                  {!paused && (
                    <span className="inline-flex items-center gap-1 t-label text-accent">
                      <Circle className="h-1.5 w-1.5 fill-current animate-pulse-soft" /> Watching
                    </span>
                  )}
                </div>
                {a.label && <div className="mt-0.5 t-caption t-muted">{a.label}</div>}

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {kinds.map((k) => {
                    const Icon = KIND_META[k].icon;
                    return (
                      <span
                        key={k}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold",
                          KIND_META[k].tone,
                        )}
                      >
                        <Icon className="h-3 w-3" />
                        {triggerLabel(k, a.triggers)}
                      </span>
                    );
                  })}
                </div>

                {lastFired && (
                  <div className="mt-2 t-caption t-muted">
                    Last emailed <span className="font-semibold text-text">{lastFired}</span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => toggleStatus(a)}
                  disabled={busy}
                  aria-label={paused ? "Resume alert" : "Pause alert"}
                  title={paused ? "Resume" : "Pause"}
                  className="rounded-md p-1.5 t-muted transition-colors duration-fast ease-out hover:bg-brand/10 hover:text-brand disabled:opacity-50"
                >
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={() => remove(a.id)}
                  disabled={busy}
                  aria-label="Remove alert"
                  className="rounded-md p-1.5 t-muted transition-colors duration-fast ease-out hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
