"use client";

import { useCallback, useState } from "react";
import { Explore } from "@/components/dots/Explore";
import { Puzzle } from "@/components/dots/Puzzle";
import { useWeb } from "@/components/dots/web-client";

type View = "puzzle" | "explore";
export function ConnectDots({ day, start, other }: { day?: string; start?: string; other?: string }) {
  const { web, again } = useWeb(), [view, setView] = useState<View>(start ? "explore" : "puzzle"), [from, setFrom] = useState(start);
  // The address always opens what is on the screen, so it can be sent to someone.
  const show = useCallback((q: string) => window.history.replaceState(window.history.state, "", `/dots${q}`), []);
  const moved = useCallback((s: string, to: string | null) => show(`?s=${encodeURIComponent(s)}${to ? `&to=${encodeURIComponent(to)}` : ""}`), [show]);
  return (
    <>
      <div role="group" aria-label="View" className="mb-4 flex gap-2">
        {([["puzzle", "Today's puzzle"], ["explore", "Look around"]] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); if (v === "puzzle") show(""); }} className="pill">{label}</button>)}
      </div>
      {web ? (view === "puzzle" ? <Puzzle web={web} first={day} onExplore={(s) => { setFrom(s); setView("explore"); window.scrollTo({ top: 0 }); }} /> : <Explore key={from ?? ""} web={web} start={from ?? "TITAN"} other={other} onMove={moved} />)
        : web === null ? <div className="card p-6"><p className="text-sm t-mid">The links did not load.</p><button type="button" onClick={again} className="btn-ghost mt-3 !min-h-11">Try again</button></div>
          : <div aria-label="Loading" className="h-[620px] rounded-lg shimmer" />}
    </>
  );
}
