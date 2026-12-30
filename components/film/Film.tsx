"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { LiveDelta, LivePrice } from "@/components/anim/Live";
import { Reel } from "@/components/film/Reel";
import { markWatched, storyOf } from "@/components/film/story-client";
import { StockLogo } from "@/components/StockLogo";
import { introOf } from "@/lib/spoken";
import type { Story } from "@/lib/story";

/** A company in thirty seconds. The same hundred dots become its year, its profits, its sales, its owners and its six answers. */
export function Film({ symbol, name, work, why, active = true, corner, onAway, onEnd, onBack, onDown, next, flow, tapped, className }: {
  symbol: string; name: string;
  /** Its line of work, when it is known before the story is. */
  work?: string;
  /** Why this company is being shown. */
  why?: string;
  active?: boolean;
  corner?: ReactNode;
  onAway?: () => void;
  onEnd?: () => void;
  onBack?: () => void;
  onDown?: () => void;
  next?: { label: string; go: () => void };
  /** Go on to the next by itself. */
  flow?: boolean;
  /** Opened by a tap, so it plays even under "less motion". */
  tapped?: boolean;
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
      id={symbol} scenes={story && story.scenes} none="This story did not load" onRetry={() => setStories(({ [symbol]: _, ...rest }) => rest)} tapped={tapped} base={base} finish={{ label: "See the whole page", href: base }}
      active={active} onAway={onAway} onBack={onBack} onDown={onDown} next={next} flow={flow} intro={introOf(name, work ?? story?.work)} className={className} onEnd={() => { markWatched(symbol); onEnd?.(); }}
      head={
        <div className="mt-3 flex items-center gap-3">
          <StockLogo symbol={symbol} size="md" />
          <div className="min-w-0 flex-1 leading-tight">
            <Link href={base} onClick={onAway} className="block truncate font-semibold underline-offset-4 hover:underline">{name}</Link>
            <p className="truncate text-sm t-muted">{work ?? (story ? <><LivePrice symbol={symbol} value={story.price} /> <LiveDelta symbol={symbol} value={story.move} /></> : symbol)}</p>
          </div>
          {corner}
        </div>
      }
    />
  );
}
