"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Ring } from "@/components/film/Feed";
import { prime, useVoiceChoice } from "@/components/film/voice";
import { watched } from "@/components/film/story-client";
import type { Billing } from "@/lib/twelve";

/** Today's twelve as a row of rings, each opening its story. */
export function StoriesRow({ list }: { list: Billing[] }) {
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => setSeen(watched()), []);
  const voice = useVoiceChoice();
  return (
    <section aria-labelledby="stories">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="stories" className="t-h2">Twelve companies from today, under a minute each</h2>
        <Link href="/watch" className="inline-flex shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline max-sm:hidden">Watch all<ChevronRight className="h-4 w-4" /></Link>
      </div>
      <ul className="-mx-4 mt-3 flex gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:justify-between">
        {list.map((b, i) => (
          <li key={b.symbol} className="tile-in w-[88px] shrink-0" style={{ ["--i" as string]: i }}>
            <Link href={`/watch?s=${encodeURIComponent(b.symbol)}`} prefetch={false} onClick={() => { if (voice === "on") prime(); }} className="flex flex-col items-center gap-1.5 text-center">
              <Ring symbol={b.symbol} seen={seen.includes(b.symbol)} />
              <span className="w-full text-xs leading-tight"><span className="block truncate font-medium">{b.name}</span><span className="mt-0.5 line-clamp-2 t-muted">{b.why}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
