"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { LiveDelta, LivePrice } from "@/components/anim/Live";
import { Reel } from "@/components/film/Reel";
import { markWatched, storyOf } from "@/components/film/story-client";
import { StockLogo } from "@/components/StockLogo";
import type { Story } from "@/lib/story";

/** A company in thirty seconds. The same hundred dots become its year, its profits, its sales, its owners and its six answers. */
export function Film({ symbol, name, why, active = true, corner, onAway, onEnd, onBack, next, className }: {
  symbol: string; name: string;
  /** Why this company is being shown. */
  why?: string;
  active?: boolean;
  corner?: ReactNode;
  onAway?: () => void;
  onEnd?: () => void;
  onBack?: () => void;
  next?: { label: string; go: () => void };
  className?: string;
}) {
  const [stories, setStories] = useState<Record<string, Story | null>>({}), story = stories[symbol], base = `/stock/${encodeURIComponent(symbol)}`;
  useEffect(() => {
    if (!active || story !== undefined) return;
    let gone = false;
    void storyOf(symbol).then((s) => { if (!gone) setStories((all) => ({ ...all, [symbol]: s })); });
    return () => { gone = true; };
  }, [symbol, active, story]);
  return (
    <Reel
      id={symbol} scenes={story && story.scenes} none="No story for this company yet" base={base} finish={{ label: "See the whole page", href: base }}
      active={active} onAway={onAway} onBack={onBack} next={next} className={className} onEnd={() => { markWatched(symbol); onEnd?.(); }}
      head={
        <div className="mt-3 flex items-center gap-3">
          <StockLogo symbol={symbol} size="md" />
          <div className="min-w-0 flex-1 leading-tight">
            <Link href={base} onClick={onAway} className="block truncate font-semibold underline-offset-4 hover:underline">{name}</Link>
            <p className="truncate text-sm t-muted">{why ?? (story ? <><LivePrice symbol={symbol} value={story.price} /> <LiveDelta symbol={symbol} value={story.move} /></> : symbol)}</p>
          </div>
          {corner}
        </div>
      }
    />
  );
}
