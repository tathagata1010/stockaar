"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { canSpeak, prime, setVoice, useVoiceChoice } from "@/components/film/voice";
import { cn } from "@/lib/utils";

/** Turns the voice on and off, for every story at once. It says its name until it has been used. */
export function VoiceButton({ speaking = false, trouble = null }: { speaking?: boolean; trouble?: null | "tap" | "none" }) {
  const choice = useVoiceChoice(), [can, setCan] = useState(false), on = choice === "on";
  useEffect(() => setCan(canSpeak()), []);
  if (!can) return null;
  return (
    <button type="button" aria-pressed={on} aria-label={on ? "Turn the voice off" : "Turn the voice on"} title={trouble === "none" && on ? "This browser has no voice to read with" : undefined}
      onClick={() => {
        // A phone that held the voice back needs this very tap, and then the picture is read again.
        if (!on) prime(); else if (trouble === "tap") { prime(); setVoice(false); setTimeout(() => setVoice(true), 80); return; }
        setVoice(!on);
      }} className={cn("btn-ghost !min-h-11 shrink-0 !px-3", on && "border-fg")}>
      {on && !trouble ? (speaking ? <Bars /> : <Volume2 className="h-4 w-4" />) : <VolumeX className="h-4 w-4" />}
      {(choice === null || (on && trouble === "tap")) && <span className="text-sm max-[379px]:hidden">{on ? "Tap for voice" : "Voice"}</span>}
    </button>
  );
}
/** Four bars that move for as long as something is being said. */
const Bars = () => <span aria-hidden className="flex h-4 w-4 items-center justify-between">{[0, 1, 2, 3].map((i) => <span key={i} className="saying h-3.5 w-[2.5px] rounded-full bg-current" style={{ animationDelay: `${i * -170}ms` }} />)}</span>;
