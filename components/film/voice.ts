"use client";

// The voice of the moving pictures: Siddhant, the same man who speaks in the videos. Every sentence
// he can say here was recorded once and waits as a small file under /voice (docs/VOICE.md). No other
// voice stands in for him: a sentence he has not recorded yet is left to the screen.
// Phones let a page make a sound only after a tap, which is why the buttons that start a story call
// `prime` first.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BREATH, clipId, takes } from "@/lib/spoken";

const KEY = "stockaar:voice:v1", heard = new Set<() => void>();
let choice: "on" | "off" | null | undefined;
const read = () => { if (choice === undefined) { try { const v = localStorage.getItem(KEY); choice = v === "on" || v === "off" ? v : null; } catch { choice = null; } } return choice; };
export function setVoice(on: boolean) { choice = on ? "on" : "off"; try { localStorage.setItem(KEY, choice); } catch { /* storage is off */ } heard.forEach((f) => f()); }
/** Null until the reader has chosen once. */
export const useVoiceChoice = () => useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, read, () => null);

// --- his recordings
/** What he has recorded: the name of each clip and its length in tenths of a second. */
let lengths: Record<string, number> | null = null, asking: Promise<Record<string, number>> | null = null;
function listed() {
  asking ??= fetch("/voice/list.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((l: Record<string, number>) => (lengths = l)).catch(() => { asking = null; return {}; });
  return asking;
}
const clips = new Map<string, Promise<string>>();
/** One sentence, fetched whole so that nothing is waited for in the middle of a story. The last sixty are kept. */
function clip(id: string): Promise<string> {
  const had = clips.get(id);
  if (had) return had;
  const work = fetch(`/voice/${id}.mp3`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => URL.createObjectURL(b));
  clips.set(id, work);
  work.catch(() => clips.delete(id));
  if (clips.size > 60) { const [old, url] = clips.entries().next().value!; clips.delete(old); void url.then((u) => URL.revokeObjectURL(u), () => { /* never arrived */ }); }
  return work;
}

// --- the one player
let player: HTMLAudioElement | null = null, hush = "";
/** A twentieth of a second of nothing, as a WAV file. */
function silence() {
  if (hush) return hush;
  const n = 400, b = new DataView(new ArrayBuffer(44 + n)), text = (at: number, s: string) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); b.setUint32(4, 36 + n, true); text(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); text(36, "data"); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return (hush = URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" })));
}
/** Call this inside a tap. A phone lets a page play sound only through a player that was started by one. */
export function prime() {
  void listed();
  player ??= new Audio();
  if (!player.paused) return;
  player.src = silence();
  player.play().catch(() => { /* asked again by the next tap */ });
}

/**
 * Says `lines` one after another while `go` is true. A pause stops him, and going on begins where he
 * stopped. `done` is called after the last one, and
 * again when the reader goes on from a stop that came after it. `trouble` means that nothing can be heard for
 * this picture, so it should keep its own time. `ms` is how long he takes over it.
 */
export function useNarrator({ id, lines, ahead, on, go, done }: { /** Changes with every picture. */ id: string; lines: string[] | null; /** What comes after, fetched in good time. */ ahead?: string[] | null; on: boolean; go: boolean; done: () => void }) {
  const [speaking, setSpeaking] = useState(false), [trouble, setTrouble] = useState<null | "tap" | "none">(null), place = useRef({ id: "", n: 0, at: 0, over: false }), after = useRef(done), text = useRef({ lines, ahead });
  after.current = done; text.current = { lines, ahead };
  const ready = !!lines;
  useEffect(() => { if (on) void listed(); else setTrouble(null); }, [on]);
  useEffect(() => {
    const p = place.current;
    if (p.id !== id) { place.current = { id, n: 0, at: 0, over: false }; setTrouble(null); return begin(place.current); }
    return begin(p);
    function begin(p: { n: number; at: number; over: boolean }) {
      if (!on || !go || !ready) return;
      // Stopped between his last word and the next picture: going on still owes the reader that picture.
      if (p.over) { after.current(); return; }
      const a = (player ??= new Audio());
      let off = false, breath = 0, started = false, playing = false;
      void (async () => {
        const known = await listed(), mine = (all?: string[] | null) => (all ?? []).map(clipId).filter((c) => known[c]), say = mine(text.current.lines);
        if (off) return;
        if (!say.length) { setTrouble("none"); return; }
        const next = async (): Promise<void> => {
          if (off) return;
          if (p.n >= say.length) { p.over = true; setSpeaking(false); after.current(); return; }
          [...say.slice(p.n + 1, p.n + 3), ...(p.n >= say.length - 2 ? mine(text.current.ahead).slice(0, 2) : [])].forEach((c) => void clip(c).catch(() => { /* asked for again when it is its turn */ }));
          try {
            const url = await clip(say[p.n]);
            if (off) return;
            a.onended = () => { if (off || a.src !== url) return; playing = false; p.n++; p.at = 0; breath = window.setTimeout(next, p.n < say.length ? BREATH : 0); };
            a.src = url;
            if (p.at > 0.3) a.currentTime = p.at;
            started = true;
            await a.play();
            if (off) return;
            playing = true; setTrouble(null); setSpeaking(true);
          } catch (e) {
            if (off || (e instanceof DOMException && e.name === "AbortError")) return;
            setSpeaking(false);
            // Not started by a tap: the button asks for one. Anything else is a clip that did not come, and the picture goes on without him.
            setTrouble(e instanceof DOMException && e.name === "NotAllowedError" ? "tap" : "none");
          }
        };
        void next();
      })();
      return () => { off = true; window.clearTimeout(breath); a.onended = null; if (playing) p.at = a.currentTime; if (started) a.pause(); setSpeaking(false); };
    }
  }, [id, on, go, ready]);
  return { speaking, trouble, ms: lines ? takes(lines.filter((l) => !lengths || lengths[clipId(l)]), lengths) : 0 };
}
