"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Lightbulb, Undo2 } from "lucide-react";
import { Chain } from "@/components/dots/Chain";
import { Stage } from "@/components/dots/Stage";
import { buzz, keepGames, readGames } from "@/components/dots/web-client";
import { Burst } from "@/components/anim/Burst";
import { still } from "@/components/anim/canvas";
import { today } from "@/components/desk/useDesk";
import { ShareText } from "@/components/play/ShareText";
import { StockLogo } from "@/components/StockLogo";
import { because, distances, dotsNo, dotsRun, dotsShare, hubName, hubsOf, indexIn, isDotsDay, pairOn, plain, route, type Game, type Games, type Step, type Web } from "@/lib/links";
import { cn } from "@/lib/utils";

const dayName = (d: string) => new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const links = (n: number) => `${n} ${n === 1 ? "link" : "links"}`;

/** Get from one company to another by way of what they share. Everything played stays in this browser. */
export function Puzzle({ web, first, onExplore }: { web: Web; first?: string; onExplore: (symbol: string) => void }) {
  const [day, setDay] = useState(() => (first && isDotsDay(first, today()) ? first : today())), [games, setGames] = useState<Games>({}), [open, setOpen] = useState<number | null>(null), [hint, setHint] = useState<Step | null>(null), [asked, setAsked] = useState(false), [best, setBest] = useState(false), [fresh, setFresh] = useState(false);
  useEffect(() => setGames(readGames()), []);
  useEffect(() => { setOpen(null); setHint(null); setAsked(false); setBest(false); setFresh(false); }, [day]);

  const hubs = useMemo(() => hubsOf(web, true), [web]), pair = useMemo(() => pairOn(web, hubs, day), [web, hubs, day]), far = useMemo(() => (pair ? distances(web, hubs, pair.to) : []), [web, hubs, pair]);
  const game = games[day], path = useMemo<Step[]>(() => {
    // A link that is no longer on file ends the way there.
    const out: Step[] = [];
    for (const p of game?.path ?? []) { const via = web.h.findIndex((h) => hubName(h) === p.h), to = indexIn(web, p.s); if (via < 0 || to < 0) break; out.push({ via, to }); }
    return out;
  }, [game, web]);
  const top = useRef<HTMLDivElement>(null);
  if (!pair) return <p className="card p-6 text-sm t-mid">There is no puzzle for this day. Look around the web instead.</p>;

  const at = path.at(-1)?.to ?? pair.from, before = path.length > 1 ? path.at(-2)!.to : pair.from, left = far[at], done = game?.done, no = dotsNo(day), A = plain(web.n[pair.from]), B = plain(web.n[pair.to]);
  const save = (g: Game) => { const all = { ...readGames(), [day]: g }; keepGames(all); setGames(all); };
  const now: Game = game ?? { path: [], hints: 0, best: pair.best };
  const go = (to: number) => {
    if (open === null) return;
    const won = to === pair.to;
    buzz(won ? [12, 60, 12, 60, 24] : 8);
    save({ ...now, path: [...now.path.slice(0, path.length), { h: hubName(web.h[open]), s: web.s[to] }], ...(won && { done: "won" as const }) });
    setOpen(null); setHint(null); setAsked(false); setFresh(won);
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start", behavior: still() ? "instant" : "smooth" });
  };
  const back = () => { save({ ...now, path: now.path.slice(0, path.length - 1) }); setOpen(null); setHint(null); setAsked(false); };
  const help = () => { const s = route(web, hubs, at, pair.to)?.[0]; if (!s) return; setHint(s); if (!asked) save({ ...now, hints: now.hints + 1 }); setAsked(true); setOpen((o) => (o === s.via ? o : null)); };
  const way = done ? (done === "won" && !best ? path : route(web, hubs, pair.from, pair.to) ?? []) : [], played = Object.values(games).filter((g) => g.done), won = played.filter((g) => g.done === "won");
  const says = !path.length ? `The fewest is ${links(pair.best)}. Tap a circle to see who is in it.` : `${left < far[before] ? "Closer" : left > far[before] ? "Further away" : "No closer"}. ${because(web, path.at(-1)!.via, before, at)}.`;
  const earlier = Array.from({ length: 6 }, (_, i) => new Date(Date.parse(today()) - i * 86_400_000).toISOString().slice(0, 10)).filter((d) => isDotsDay(d, today()));

  return (
    <div ref={top} className="scroll-mt-20">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)]">
        <section aria-label="Puzzle" className="card min-w-0 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl font-semibold leading-tight tracking-tight sm:text-2xl">Connect {A} to {B}</h2>
            <p className="shrink-0 pt-1 text-sm tabular-nums t-muted">No. {no}</p>
          </div>
          <Track web={web} from={pair.from} to={pair.to} path={path} left={done ? 0 : left} shown={done === "shown"} party={fresh} />
          <p aria-live="polite" key={path.length + (done ?? "")} className={cn("arrive text-sm leading-snug t-mid", !done && "min-h-[2.5rem] sm:min-h-0")}>
            {done === "won" ? `${path.length <= pair.best ? "Connected, in the fewest links possible" : `Connected in ${links(path.length)}. The fewest is ${pair.best}`}.` : done === "shown" ? `This is the shortest way, in ${links(pair.best)}.` : says}
          </p>
          {done ? <div className="mt-5 max-w-lg"><Chain web={web} from={pair.from} steps={way} /></div> : (
            <>
              <Stage web={web} hubs={hubs} at={at} open={open} onOpen={(h) => { buzz(); setOpen(h); }} onGo={go} target={pair.to} been={[pair.from, ...path.map((p) => p.to)]} hint={hint && { hub: hint.via, company: hint.to }} className="mt-3" />
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
                <button type="button" onClick={back} disabled={!path.length} className="btn-ghost !min-h-11 disabled:opacity-40"><Undo2 className="h-4 w-4" />Step back</button>
                <button type="button" onClick={help} aria-pressed={!!hint} className="btn-ghost !min-h-11"><Lightbulb className="h-4 w-4" />Hint</button>
                {(path.length > pair.best || now.hints > 1) && <button type="button" onClick={() => { save({ ...now, done: "shown" }); setOpen(null); }} className="btn-ghost !min-h-11">Show me the way</button>}
              </div>
            </>
          )}
        </section>

        <section aria-label="How it is going" className="card min-w-0 self-start p-4 sm:p-6">
          {done ? (
            <>
              <h2 className="t-h3">{done === "won" ? (path.length <= pair.best && !now.hints ? "A perfect one" : "Well connected") : "Another one comes tomorrow"}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <ShareText text={dotsShare(web, no, pair, now, `${typeof window === "undefined" ? "" : window.location.origin}/dots`)} />
                {done === "won" && path.length > pair.best && <button type="button" aria-pressed={best} onClick={() => setBest((b) => !b)} className="btn-ghost !min-h-11">{best ? "Show my way" : "Show the shortest"}</button>}
                <button type="button" onClick={() => onExplore(web.s[pair.to])} className="btn-ghost !min-h-11">Look around from {B}<ArrowRight className="h-4 w-4" /></button>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-hairline pt-4 text-center">
                {([["Played", played.length], ["Connected", won.length], ["Days in a row", dotsRun(games, today())]] as const).map(([l, v]) => <p key={l}><span className="num-in block text-2xl font-semibold tabular-nums">{v}</span><span className="text-xs t-muted">{l}</span></p>)}
              </div>
              <p className="mt-4 text-sm t-mid">A new pair comes at midnight. Today there is also a <Link href="/play" className="font-medium text-fg underline underline-offset-4">company to guess</Link>.</p>
            </>
          ) : (
            <>
              <h2 className="t-h3">What ties {B} to others</h2>
              <p className="mt-1 text-sm t-mid">Reach any company in one of these, and you are one link away.</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {hubs[pair.to].map((h) => <li key={h}><HubTag web={web} hub={h} /></li>)}
              </ul>
            </>
          )}
        </section>
      </div>
      {earlier.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm t-mid">Play another day</span>
          {earlier.map((d, i) => <button key={d} type="button" className="pill" aria-pressed={d === day} onClick={() => setDay(d)}>{games[d]?.done === "won" && <Check aria-label="Connected" className="h-3.5 w-3.5" />}{i === 0 ? "Today" : dayName(d)}</button>)}
        </div>
      )}
    </div>
  );
}

export function HubTag({ web, hub, onClick }: { web: Web; hub: number; onClick?: () => void }) {
  const h = web.h[hub], inside = <><span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `rgb(var(${{ group: "--d-2", owner: "--d-4", theme: "--d-1", work: "--d-3" }[h.k]}))` }} /><span className="min-w-0 truncate">{hubName(h)}</span><span className="tabular-nums t-muted">{h.m.length}</span></>;
  return onClick ? <button type="button" onClick={onClick} className="pill max-w-full">{inside}</button> : <span className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-bg-2 px-3 text-sm">{inside}</span>;
}

/** The whole way on one line: where it began, each stop, and one empty dot for every company still between. */
function Track({ web, from, to, path, left, shown, party }: { web: Web; from: number; to: number; path: Step[]; left: number; shown: boolean; /** Just won. */ party: boolean }) {
  const stops = [from, ...path.map((p) => p.to)], there = stops.at(-1) === to, seen = stops.length > 5 ? [stops[0], -1, ...stops.slice(-3)] : stops;
  return (
    <div aria-hidden className="my-3 flex items-center">
      {seen.map((c, i) => c < 0 ? <span key={i} className="px-1 text-sm t-muted">…</span> : (
        <span key={`${i}-${c}`} className="contents">
          {i > 0 && seen[i - 1] >= 0 && <Dots on />}
          <span className="chain-stop relative shrink-0">{party && there && i === seen.length - 1 && <Burst late={260} far={52} n={20} />}<StockLogo symbol={web.s[c]} size={i === 0 || (there && i === seen.length - 1) ? "md" : "sm"} className={cn((i === seen.length - 1 || (there && i === 0)) && "outline outline-2 outline-offset-2 outline-mark")} /></span>
        </span>
      ))}
      {!there && (
        <>
          {Array.from({ length: Math.max(0, Math.min(left, 6) - 1) }, (_, i) => <span key={`${path.length}-${i}`} className="contents"><Dots /><span className="chain-stop h-4 w-4 shrink-0 rounded-full border-2 border-dashed border-border-strong" style={{ animationDelay: `${200 + i * 90}ms` }} /></span>)}
          <Dots />
          <span className="shrink-0"><StockLogo symbol={web.s[to]} className={cn(shown && "outline outline-2 outline-offset-2 outline-mark")} /></span>
        </>
      )}
    </div>
  );
}
const Dots = ({ on }: { on?: boolean }) => <span className="flex min-w-3 max-w-16 flex-1 items-center justify-evenly px-1">{[0, 1, 2].map((i) => <span key={i} className={cn("h-1 w-1 rounded-full", on ? "chain-stop bg-mark" : "bg-border-strong", i === 1 ? "" : "max-[360px]:hidden")} style={on ? { animationDelay: `${i * 80}ms` } : undefined} />)}</span>;
