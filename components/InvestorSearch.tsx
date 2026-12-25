"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** The address holds the search, so a result can be shared and Back works. */
export function InvestorSearch({ query }: { query: string }) {
  const router = useRouter();
  const [text, setText] = useState(query);
  const [pending, start] = useTransition();
  const sent = useRef(query);
  useEffect(() => {
    const q = text.trim();
    if (q === sent.current) return;
    const t = setTimeout(() => {
      sent.current = q;
      start(() => router.replace(q ? `/investors?q=${encodeURIComponent(q)}` : "/investors", { scroll: false }));
    }, 300);
    return () => clearTimeout(t);
  }, [text, router]);
  return (
    <label className="relative block max-w-xl">
      <span className="sr-only">Search shareholders by name</span>
      <Search aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
      <input type="search" autoCorrect="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder="Jhunjhunwala, SBI Mutual Fund, Government of Singapore" className={cn("h-11 w-full rounded-md border border-border bg-card pl-9 pr-3 text-base outline-none focus:border-brand sm:text-sm", pending && "opacity-60")} autoComplete="off" />
    </label>
  );
}
