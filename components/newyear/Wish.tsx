"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, MessageCircle, Share2 } from "lucide-react";
import { YearTurn } from "@/components/newyear/YearTurn";
import { count } from "@/components/share/count";
import { Send } from "@/components/share/Send";
import { APPS, sentLink } from "@/lib/came";
import { cleanName, nameIn } from "@/lib/new-year";
import type { YearTurn as Turn } from "@/lib/new-year-data";

/** A greeting to open and to send on. The sender's name travels after the # of the link, a part no browser sends to a server. */
export function Wish({ turn }: { turn: Turn }) {
  const [from, setFrom] = useState(""), [name, setName] = useState(""), next = turn.year + 1, mine = cleanName(name);
  useEffect(() => {
    const read = () => setFrom(nameIn(location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  // Filled in at the tap, since only the browser knows its own address.
  const send = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.currentTarget.href = APPS.whatsapp(`Happy New Year ${next}! ${mine ? `${mine} sent you a wish.` : "A wish for you."} Tap to light the sky:`, `${sentLink(location.origin, "/wish", "whatsapp")}${mine ? `#${encodeURIComponent(mine)}` : ""}`);
    count("sent", { via: "whatsapp", page: "wish" });
  };
  return (
    <YearTurn turn={turn} wish={from} className="h-[max(540px,calc(100dvh-11.5rem))] sm:h-[max(560px,calc(100dvh-12rem))]">
      <div className="mx-auto mt-3 w-full max-w-md">
        <label htmlFor="wish-name" className="text-sm font-medium">{from ? "Now send yours" : "Send this wish"}</label>
        <input id="wish-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="off" enterKeyHint="done" placeholder="Your name, if you like" className="mt-1.5 h-12 w-full rounded-lg border border-border-strong bg-card px-3.5 text-base outline-none focus-visible:border-fg" />
        <div className="mt-2.5 flex gap-2">
          <a href="https://wa.me/" onClick={send} target="_blank" rel="noopener noreferrer" className="btn-brand !min-h-12 min-w-0 flex-1 !text-base"><MessageCircle aria-hidden className="h-5 w-5 shrink-0" /><span className="truncate">{mine ? `Send as ${mine}` : "Send on WhatsApp"}</span></a>
          <Send of="/wish" title={`Happy New Year ${next}`} text={`Happy New Year ${next}!`} label="A picture for your status" className="btn-ghost !min-h-12 shrink-0 !px-4"><Share2 aria-hidden className="h-4 w-4" /> Status</Send>
        </div>
        <Link href={`/${turn.year}`} className="hit mt-3 flex items-center justify-center gap-1.5 text-sm t-mid underline-offset-4 hover:underline">What {turn.year} did to the market, in one minute <ArrowRight aria-hidden className="h-4 w-4" /></Link>
      </div>
    </YearTurn>
  );
}
