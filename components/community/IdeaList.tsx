"use client";

// Every vote is one dot. Yours drops in when you tap, and is the coloured one.
import { useEffect, useMemo, useState } from "react";
import { ChevronUp } from "lucide-react";
import { count } from "@/components/share/count";
import { ranked, type Counts, type Idea } from "@/lib/ideas";
import { cn } from "@/lib/utils";

const KEY = "stockaar:ideas:v1", MOST_DOTS = 48;
/** `device`: a random number made here at the first vote, so that one device counts once. `voted`: how many votes each idea had after ours. */
type Kept = { device: string; voted: Counts };
const read = (): Kept | null => { try { const k = JSON.parse(localStorage.getItem(KEY) ?? "null"); return typeof k?.device === "string" && k.voted && typeof k.voted === "object" ? k : null; } catch { return null; } };
const keep = (k: Kept) => { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* private window */ } };

export function IdeaList({ ideas, votes }: { ideas: Idea[]; votes: Counts | null }) {
  const [mine, setMine] = useState<Kept | null>(null), [now, setNow] = useState<Counts>(votes ?? {}), [busy, setBusy] = useState<string | null>(null), [wrong, setWrong] = useState("");
  // The page may be a few minutes old, so it is never behind what this device last saw.
  useEffect(() => { const k = read(); if (k) { setMine(k); setNow((n) => { const next = { ...n }; for (const [id, v] of Object.entries(k.voted)) next[id] = Math.max(next[id] ?? 0, v); return next; }); } }, []);
  // The order is the one the page came with: a row must not move away under a thumb.
  const rows = useMemo(() => ranked(ideas, votes ?? {}), [ideas, votes]);

  async function tap(id: string) {
    if (busy) return;
    const k = mine ?? { device: crypto.randomUUID(), voted: {} }, on = !(id in k.voted), before = now[id] ?? 0;
    setBusy(id); setWrong("");
    const show = (voted: Counts, n: number) => { setMine({ ...k, voted }); setNow((c) => ({ ...c, [id]: n })); };
    const rest = Object.fromEntries(Object.entries(k.voted).filter(([x]) => x !== id));
    show(on ? { ...rest, [id]: before + 1 } : rest, Math.max(0, before + (on ? 1 : -1)));
    const got = await fetch("/api/ideas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: id, device: k.device, on }) })
      .then(async (r) => ({ ok: r.ok, body: (await r.json().catch(() => ({}))) as { data?: { votes: number }; error?: string } }), () => ({ ok: false, body: { error: "You seem to be offline. Your vote was not counted." } as { data?: { votes: number }; error?: string } }));
    if (got.ok && got.body.data) {
      const voted = on ? { ...rest, [id]: got.body.data.votes } : rest;
      show(voted, got.body.data.votes); keep({ device: k.device, voted });
      if (on) count("voted", { idea: id });
    } else { show(k.voted, before); setWrong(got.body.error || "Your vote could not be saved. Try again in a minute."); }
    setBusy(null);
  }

  return (
    <div>
      <ul className="space-y-3">
        {rows.map((i) => {
          const n = now[i.id] ?? 0, voted = !!mine && i.id in mine.voted;
          return (
            <li key={i.id} className="card flex items-stretch gap-4 p-3 sm:p-4">
              <button type="button" aria-pressed={voted} aria-label={`Vote for: ${i.title}. ${n} ${n === 1 ? "vote" : "votes"} so far`} onClick={() => tap(i.id)}
                className={cn("flex w-14 shrink-0 flex-col items-center justify-center rounded-lg border py-2 transition-colors", voted ? "border-brand bg-brand text-brand-fg" : "border-border-strong hover:bg-bg-2")}>
                <ChevronUp aria-hidden className="h-5 w-5" /><span className={cn("font-semibold tabular-nums leading-tight", n ? "text-lg" : "text-sm")}>{n || "Vote"}</span>
              </button>
              <div className="min-w-0 flex-1 self-center">
                <h3 className="t-h3">{i.title}{i.building && <span className="ml-2 text-sm font-normal t-muted">Being built</span>}</h3>
                <p className="mt-0.5 text-sm leading-relaxed t-mid">{i.text}</p>
                {n > 0 && <VoteDots n={n} mine={voted} />}
              </div>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className={cn("mt-3 text-sm", wrong ? "font-medium text-danger" : "t-muted")}>{wrong || "Votes decide what we look at first. They are not a promise that it will be built."}</p>
    </div>
  );
}

function VoteDots({ n, mine }: { n: number; mine: boolean }) {
  const shown = Math.min(n, MOST_DOTS);
  return (
    <span aria-hidden className="mt-2 flex flex-wrap gap-1">
      {Array.from({ length: shown }, (_, i) => <i key={i} className={cn("h-2 w-2 rounded-full", i === shown - 1 && mine ? "vote-dot" : "bg-border-strong")} />)}
      {n > shown && <span className="ml-1 text-xs leading-none t-muted">and {n - shown} more</span>}
    </span>
  );
}
