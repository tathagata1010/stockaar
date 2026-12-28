"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

export function ShareButton({ symbol, name, small = false }: { symbol: string; name: string; /** The icon alone. */ small?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = `${name} (${symbol}) on ${APP_NAME}`;
    const text = `${name} (${symbol}) — share price, scorecard, and analysis on ${APP_NAME}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
    } catch {
      // user cancelled or share unsupported — fall through to copy
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <button onClick={share} className={small ? "flex h-10 w-10 items-center justify-center rounded-full t-mid hover:bg-bg-2" : "btn-ghost"} aria-label={small ? (copied ? "Link copied" : "Share") : undefined} type="button">
      {copied ? <Check className={small ? "h-5 w-5" : "h-3.5 w-3.5"} /> : <Share2 className={small ? "h-5 w-5" : "h-3.5 w-3.5"} />}
      {!small && (copied ? "Link copied" : "Share")}
    </button>
  );
}
