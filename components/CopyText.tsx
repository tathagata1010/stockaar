"use client";

import { useState } from "react";

export function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this", text);
    }
  }
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border-strong p-2 pl-3">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-sm">{text}</code>
      <button type="button" onClick={copy} className="btn-brand shrink-0">{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}
