"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

/** Sends a game's result: the phone's own share sheet, or a copy. */
export function ShareText({ text, label = "Challenge a friend" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn-brand !min-h-11" onClick={async () => {
      if (navigator.share) { await navigator.share({ text }).catch(() => {}); return; }
      try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt("Copy this", text); }
    }}>{copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}{copied ? "Copied" : label}</button>
  );
}
