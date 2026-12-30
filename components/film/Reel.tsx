"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, CircleAlert, Minus, Pause, Play, RotateCcw } from "lucide-react";
import { still } from "@/components/anim/canvas";
import { DotStage, Tags, Words, type Pace } from "@/components/anim/DotStage";
import { pictureOf, ringAt } from "@/components/film/picture";
import { prime, useNarrator, useVoiceChoice } from "@/components/film/voice";
import { VoiceButton } from "@/components/film/VoiceButton";
import { StockLogo } from "@/components/StockLogo";
import { asHive, listTop, type Look } from "@/lib/dots";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { script } from "@/lib/spoken";
import { DOTS, type Scene } from "@/lib/story";
import { cn } from "@/lib/utils";

/** Long enough to watch the dots land and then read both sentences. */
const lasts = (s: Scene) => 3_600 + `${s.says} ${s.note}`.split(" ").length * 170;
const PACE: Record<Scene["kind"], Pace> = { year: "sweep", stacks: "swarm", split: "swarm", list: "sweep", rank: "sweep", letter: "swarm", figure: "swarm", verdict: "swarm" };

/**
 * Pictures told one after another by the same dots, each with one sentence. Plays by itself
 * with a pause button; under "less motion" only once the reader has asked. A voice can read them, and then each picture
 * stays until it has been read. It stops at the end, or with `flow` goes on to what comes next.
 * Film.tsx puts a company's story in it, and /2026 the market's year.
 */
export function Reel({ id, scenes, count = 5, none = "Nothing to show yet", head, intro, flow = false, tapped = false, onRetry, base = "", finish, active = true, onAway, onEnd, onBack, onDown, next, className }: {
  /** What is being told. A new one starts from its first picture, with the same dots. */
  id: string;
  /** Undefined while it loads, null when there is nothing. */
  scenes: Scene[] | null | undefined;
  /** How many pictures to expect while it loads. */
  count?: number;
  none?: string;
  /** Who or what it is about, above the pictures. */
  head?: ReactNode;
  /** Said before the first picture, one sentence to a line. */
  intro?: string;
  /** Go on to `next` by itself after the last picture. */
  flow?: boolean;
  /** The reader opened it, so it may play under "less motion", without the movement. */
  tapped?: boolean;
  /** Asks again for one that did not load. */
  onRetry?: () => void;
  /** The page a verdict's links are on. */
  base?: string;
  /** The last button, when nothing follows. */
  finish: { label: string; href: string };
  /** False while it is off screen or closed. */
  active?: boolean;
  /** A link inside was followed. */
  onAway?: () => void;
  /** The last picture has arrived. */
  onEnd?: () => void;
  onBack?: () => void;
  /** Swiped down. */
  onDown?: () => void;
  /** What comes after the last picture. */
  next?: { label: string; go: () => void };
  className?: string;
}) {
  const [at, setAt] = useState({ id, i: 0 });
  const [playing, setPlaying] = useState(true), [held, setHeld] = useState(false), [calm, setCalm] = useState(false), [away, setAway] = useState(false);
  const i = at.id === id ? at.i : 0, scene = scenes?.[i], last = !!scenes && i === scenes.length - 1, stops = last && !(flow && next);

  const asked = useRef(tapped);
  useEffect(() => {
    if (still()) { setCalm(true); if (!asked.current) setPlaying(false); }
    const look = () => setAway(document.hidden);
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  const ended = useRef(onEnd);
  ended.current = onEnd;
  useEffect(() => { if (last && active) ended.current?.(); }, [last, active, id]);

  const go = (by: number) => {
    if (!scenes) return;
    if (i + by >= scenes.length) next?.go();
    else if (i + by < 0) onBack?.();
    else setAt({ id, i: i + by });
  };
  const turn = useRef(go);
  turn.current = go;
  const swipe = useSwipe((way) => { if (way === "down") onDown?.(); else go(way === "left" ? 1 : -1); });
  // A tap on the left third goes back, elsewhere on. Holding a finger down keeps the picture still.
  const press = useRef<{ at: number; x: number; y: number; timer: number } | null>(null);
  const release = () => { if (press.current) window.clearTimeout(press.current.timer); press.current = null; setHeld(false); };
  const hold = {
    onPointerDown: (e: React.PointerEvent) => { release(); press.current = { at: Date.now(), x: e.clientX, y: e.clientY, timer: window.setTimeout(() => setHeld(true), 220) }; },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const p = press.current, box = e.currentTarget.getBoundingClientRect();
      release();
      if (!p || e.button || Date.now() - p.at > 220 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10 || scene?.kind === "verdict") return;
      go(e.clientX - box.left < box.width / 3 ? -1 : 1);
    },
    onPointerCancel: release, onPointerLeave: release,
  };

  const key = scene ? `${id}:${i}` : `wait:${id}`, going = playing && active && !held && !away && !!scene, running = going && !stops;
  const voice = useVoiceChoice() === "on", lines = useMemo(() => (scene ? script(scene, i === 0 ? intro : undefined) : null), [scene, i, intro]), ahead = useMemo(() => (scenes?.[i + 1] ? script(scenes[i + 1]) : null), [scenes, i]);
  const { speaking, trouble, ms } = useNarrator({ id: key, lines, ahead, on: voice, go: going, done: () => { if (running) later.current = window.setTimeout(() => go(1), 500); } });
  // The voice says when a picture is done. Without one, or where it cannot be heard, the bar does.
  const later = useRef(0), told = voice && !trouble && !!lines;
  useEffect(() => () => window.clearTimeout(later.current), [key, running]);
  // Under "less motion" there is no bar to wait for, so a clock turns the page.
  useEffect(() => {
    if (!calm || !running || told || !scene) return;
    const t = window.setTimeout(() => turn.current(1), lasts(scene) + (last ? 2_500 : 0));
    return () => window.clearTimeout(t);
  }, [calm, running, told, scene, last]);
  // A phone left alone for half a minute goes dark, which would end a story that is being listened to.
  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, off = false;
    navigator.wakeLock.request("screen").then((l) => { if (off) void l.release(); else lock = l; }).catch(() => { /* battery saver, or not allowed */ });
    return () => { off = true; void lock?.release().catch(() => { /* already let go */ }); };
  }, [running]);
  const place = useMemo(() => (w: number, h: number): Look[] => (scene ? pictureOf(scene, w, h).looks : asHive(DOTS, w, h, (n) => (["d1", "d2", "d3", "d4", "soft"] as const)[n % 5])), [scene]);

  return (
    <div
      className={cn("flex min-h-0 flex-col", className)} {...swipe}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
    >
      <div aria-hidden className="flex gap-1">
        {Array.from({ length: scenes?.length ?? count }, (_, k) => (
          <span key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-bg-2">
            {scene && k < i && <span className="block h-full bg-mark" />}
            {scene && k === i && <span key={`${key}:${told}`} className={cn("block h-full bg-mark", !stops && !calm && "fill-up")} style={stops || calm ? undefined : { animationDuration: `${told ? ms : lasts(scene) + (last ? 2_500 : 0)}ms`, animationPlayState: running ? "running" : "paused" }} onAnimationEnd={() => { if (!told && !calm) go(1); }} />}
          </span>
        ))}
      </div>
      {head}
      <h2 aria-live="polite" className={cn("mt-4 flex min-h-[3.75rem] items-start font-semibold leading-tight tracking-tight", (scene?.says.length ?? 0) > 54 ? "text-xl" : "text-2xl")}>
        {scene ? <Words text={scene.says} /> : scenes === null ? none : <span className="arrive text-xl t-muted" style={{ animationDelay: "900ms" }}>Gathering its dots&hellip;</span>}
      </h2>
      <div className="relative mt-2 min-h-[250px] flex-1 select-none [-webkit-touch-callout:none]" {...hold}>
        <DotStage scene={key} place={place} pace={scene ? PACE[scene.kind] : "swarm"} thread={scene?.kind === "year"} alive={!scene && scenes !== null && active} className="absolute inset-0">
          {({ w, h }) => scene && (scene.kind === "verdict"
            ? <Verdict key={key} scene={scene} w={w} h={h} base={base} onAway={onAway} />
            : scene.kind === "list" ? <Listed key={key} rows={scene.rows} h={h} onAway={onAway} />
            : <Tags id={key} delay={scene.kind === "year" ? 1300 : 900} {...(({ tags, rule }) => ({ tags, rule }))(pictureOf(scene, w, h))} />)}
        </DotStage>
      </div>
      <p key={key} className={cn("arrive mt-2 text-sm leading-snug t-mid", scene?.kind !== "verdict" && "min-h-[2.5rem]")} style={{ animationDelay: "500ms" }}>{scene?.note}</p>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => go(-1)} disabled={i === 0 && !onBack} aria-label="Previous picture" className="btn-ghost !min-h-11 !px-3 disabled:opacity-40"><ArrowLeft className="h-4 w-4" /></button>
        {stops ? <button type="button" onClick={() => { setAt({ id, i: 0 }); setPlaying(true); }} aria-label="Play again" className="btn-ghost !min-h-11 !px-3"><RotateCcw className="h-4 w-4" /></button>
          : scenes === null ? onRetry && <button type="button" onClick={onRetry} aria-label="Try again" className="btn-ghost !min-h-11 !px-3"><RotateCcw className="h-4 w-4" /></button>
          : <button type="button" onClick={() => { if (!playing && voice) prime(); setPlaying(!playing); }} aria-label={playing ? "Pause" : "Play"} className="btn-ghost !min-h-11 !px-3">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>}
        <VoiceButton speaking={speaking} trouble={voice ? trouble : null} />
        {last || scenes === null ? (next
          ? <button type="button" onClick={next.go} className="btn-brand !min-h-11 min-w-0 flex-1"><span className="truncate">{next.label}</span><ArrowRight className="h-4 w-4 shrink-0" /></button>
          : <Link href={finish.href} onClick={onAway} className="btn-brand !min-h-11 min-w-0 flex-1"><span className="truncate">{finish.label}</span><ArrowRight className="h-4 w-4 shrink-0" /></Link>)
          : <button type="button" onClick={() => go(1)} disabled={!scenes} className="btn-brand !min-h-11 min-w-0 flex-1 disabled:opacity-40">Next<ArrowRight className="h-4 w-4" /></button>}
      </div>
    </div>
  );
}

/** The names over the rows of dots of a list. */
function Listed({ rows, h, onAway }: { rows: Extract<Scene, { kind: "list" }>["rows"]; h: number; onAway?: () => void }) {
  return (
    <ul className="absolute inset-0">
      {rows.map((r, k) => (
        <li key={r.symbol} className="arrive absolute inset-x-0" style={{ top: listTop(k, rows.length, h), animationDelay: `${500 + k * 110}ms` }}>
          <Link href={`/stock/${encodeURIComponent(r.symbol)}`} onClick={onAway} className="flex items-center gap-2 text-sm"><StockLogo symbol={r.symbol} size="sm" /><span className="min-w-0 flex-1 truncate font-medium">{r.name}</span><span className="shrink-0 font-semibold tabular-nums">{r.value}</span></Link>
        </li>
      ))}
    </ul>
  );
}

function Verdict({ scene, w, h, base, onAway }: { scene: Extract<Scene, { kind: "verdict" }>; w: number; h: number; base: string; onAway?: () => void }) {
  // The answers themselves where they fit, otherwise the questions, each a tap away from its answer.
  const ring = ringAt(w, h), tight = !ring.wide && h < 330, told = (ring.wide ? h : h - ring.y - ring.R - 14) >= scene.answers.length * 56, fine = scene.answers.filter((a) => a.good === true).length;
  return (
    <>
      <p className="arrive absolute text-center leading-tight" style={{ left: ring.x - 40, top: ring.y, width: 80, ["--off" as string]: "-50%", animationDelay: "900ms" }}>
        <span className={cn("block font-semibold tabular-nums", tight ? "text-lg" : "text-2xl")}>{fine}<span className={cn("t-muted", tight ? "text-xs" : "text-base")}> of {scene.answers.length}</span></span>
      </p>
      <ul data-scrolls className={cn("absolute bottom-0 right-0 overflow-y-auto overscroll-contain", ring.wide ? "top-0 flex flex-col justify-center" : tight ? "left-0 flex flex-col" : "left-0")} style={ring.wide ? { left: ring.x + ring.R + 36 } : { top: ring.y + ring.R + (tight ? 4 : 14) }}>
        {scene.answers.map((a, k) => (
          <li key={a.question} className={cn("arrive border-b border-hairline last:border-0", tight && "flex-1")} style={{ animationDelay: `${600 + k * 110}ms` }}>
            <Link href={base + a.href} onClick={onAway} className={cn("flex items-center gap-2.5 text-sm", tight ? "h-full" : told ? "py-1.5" : "py-2")}>
              {a.good === true ? <Check className="h-5 w-5 shrink-0 rounded-full bg-accent/10 p-[3px] text-accent" aria-label="Good sign" /> : a.good === false ? <CircleAlert className="h-5 w-5 shrink-0 rounded-full bg-warning/10 p-[3px] text-warning" aria-label="Worth a closer look" /> : <Minus className="h-5 w-5 shrink-0 rounded-full bg-bg-2 p-[3px] text-muted" aria-label="Neither good nor bad" />}
              <span className="min-w-0 flex-1 font-medium">{a.question}{told && <span className="line-clamp-2 text-xs font-normal leading-snug t-muted">{a.answer}</span>}</span>
              <ChevronRight className="h-4 w-4 shrink-0 t-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
