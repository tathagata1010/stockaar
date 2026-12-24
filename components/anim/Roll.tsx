"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A figure that turns over like a counter when it changes. Only the digits that differ move:
 * up for a rise, down for a fall. With `tint` it also takes the colour of the move for a moment.
 */
export function Roll({ value, text, tint = false, className }: { value: number; text: string; tint?: boolean; className?: string }) {
  const [now, setNow] = useState({ value, text, was: "", up: true, turns: 0 });
  if (now.text !== text) setNow({ value, text, was: now.text, up: value >= now.value, turns: now.turns + 1 });
  if (!now.turns) return <span className={className}>{text}</span>;
  // Compared from the right, so ₹999 turning into ₹1,001 lines its digits up.
  const shift = now.was.length - now.text.length;
  return (
    <span key={now.turns} className={cn(now.up ? "turned-up" : "turned-down", tint && "turned-tint", className)}>
      {[...now.text].map((c, i) => { const was = now.was[i + shift] ?? ""; return was === c ? c : <span key={i} className="turn"><span data-was={was}>{c}</span></span>; })}
    </span>
  );
}
