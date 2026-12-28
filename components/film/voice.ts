"use client";

// A voice for the moving pictures. It is the reader's own device that speaks, so it costs nothing,
// works for every company and sends nothing anywhere. Phones allow it only after a tap, which is
// why the buttons that start a story call `prime` first.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { takes } from "@/lib/spoken";

const KEY = "stockaar:voice:v1", heard = new Set<() => void>();
let choice: "on" | "off" | null | undefined;
const read = () => { if (choice === undefined) { try { const v = localStorage.getItem(KEY); choice = v === "on" || v === "off" ? v : null; } catch { choice = null; } } return choice; };
export function setVoice(on: boolean) { choice = on ? "on" : "off"; try { localStorage.setItem(KEY, choice); } catch { /* storage is off */ } heard.forEach((f) => f()); }
/** Null until the reader has chosen once. */
export const useVoiceChoice = () => useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, read, () => null);

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
/** Call this inside a tap. A phone lets a page speak only once it has done so for a tap. */
export function prime() {
  if (!canSpeak()) return;
  try { speechSynthesis.getVoices(); const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch { /* no voice here */ }
}
/** An Indian English voice when there is one, and the most natural sounding of those. */
export function bestVoice(all: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const score = (v: SpeechSynthesisVoice) => {
    const lang = v.lang.replace("_", "-").toLowerCase();
    if (!lang.startsWith("en")) return -1;
    return (lang === "en-in" ? 60 : lang === "en-gb" ? 20 : lang === "en-us" ? 12 : 6) + (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 45 : 0) + (/google|online/i.test(v.name) ? 15 : 0) - (/compact|espeak|eloquence|novelty/i.test(v.name) ? 30 : 0) + (v.default ? 1 : 0);
  };
  return all.reduce<SpeechSynthesisVoice | null>((best, v) => (score(v) > (best ? score(best) : 0) ? v : best), null);
}

/**
 * Says `lines` one after another while `go` is true. A pause stops the voice, and going on begins
 * with the sentence it stopped in. `done` is called once, after the last one. `trouble` means that
 * nothing can be heard here, so the pictures should keep their own time.
 */
export function useNarrator({ id, lines, on, go, done }: { /** Changes with every picture. */ id: string; lines: string[] | null; on: boolean; go: boolean; done: () => void }) {
  const [speaking, setSpeaking] = useState(false), [trouble, setTrouble] = useState<null | "tap" | "none">(null), place = useRef({ id: "", n: 0, over: false }), after = useRef(done), text = useRef(lines);
  after.current = done; text.current = lines;
  const ready = !!lines;
  useEffect(() => { if (!on) setTrouble(null); }, [on]);
  useEffect(() => {
    const p = place.current;
    if (p.id !== id) { p.id = id; p.n = 0; p.over = false; }
    if (!on || !go || !ready || p.over) return;
    if (!canSpeak()) { setTrouble("none"); return; }
    const say = text.current!, synth = window.speechSynthesis;
    let off = false, begun = false, quiet = 0, now: SpeechSynthesisUtterance | null = null;
    const end = () => { if (off || p.over) return; p.over = true; setSpeaking(false); after.current(); };
    const next = () => {
      if (off) return;
      if (p.n >= say.length) return end();
      const u = (now = new SpeechSynthesisUtterance(say[p.n])), voice = bestVoice(synth.getVoices());
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = "en-IN";
      u.rate = 1.1;
      const mine = () => !off && now === u;
      u.onstart = () => { if (mine()) { begun = true; setTrouble(null); setSpeaking(true); } };
      u.onend = () => { if (mine()) { p.n++; next(); } };
      u.onerror = (e) => { if (mine() && e.error !== "interrupted" && e.error !== "canceled") { setSpeaking(false); setTrouble(e.error === "not-allowed" ? "tap" : "none"); } };
      synth.speak(u);
    };
    // Some browsers drop what is said in the same breath as a cancel, and some never say that they have finished.
    synth.cancel();
    const first = setTimeout(next, 60), since = Date.now(), limit = takes(say) * 2.2 + 8_000;
    const watch = setInterval(() => {
      if (off || p.over) return;
      if (!begun && Date.now() - since > 3_500) { setTrouble((t) => t ?? "none"); return; }
      if (Date.now() - since > limit) return end();
      quiet = begun && !synth.speaking && !synth.pending ? quiet + 1 : 0;
      if (quiet >= 3) { quiet = 0; p.n++; next(); }
    }, 500);
    return () => { off = true; clearTimeout(first); clearInterval(watch); synth.cancel(); setSpeaking(false); };
  }, [id, on, go, ready]);
  return { speaking, trouble };
}
