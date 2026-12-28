"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { still } from "@/components/anim/canvas";
import { StockLogo } from "@/components/StockLogo";
import { clusterSeats, hubName, plain, sharing, threadDots, type LinkKind, type Web } from "@/lib/links";
import { cn } from "@/lib/utils";

/** One colour for each sort of link, wherever links are drawn. */
export const TINT: Record<LinkKind, string> = { group: "--d-2", owner: "--d-4", theme: "--d-1", work: "--d-3" };
export const KIND: Record<LinkKind, string> = { group: "Same group", owner: "Same owner", theme: "Same theme", work: "Same work" };
const BOX = 48, WIDE = 560;
type Item = { key: string; c: number; x: number; y: number; k: number; as: "logo" | "dot"; tint: string; i: number; /** Room for its name, in pixels. */ name?: number; sub?: string; busy?: boolean };

/**
 * One company in the middle, with what ties it to others around it. Opening a tie spreads its
 * companies out; picking one of those brings it to the middle. The same dot is the same company
 * all the way, so it is seen to travel.
 */
export function Stage({ web, hubs, at, open, onOpen, onGo, target, hint, been, className }: {
  web: Web; hubs: number[][]; /** The company in the middle. */ at: number; /** The hub that is spread out. */ open: number | null;
  onOpen: (hub: number | null) => void; onGo: (company: number) => void;
  /** Ringed wherever it turns up. */ target?: number; /** The hub or company to look at next. */ hint?: { hub: number; company: number } | null; been?: number[]; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState<{ w: number; h: number } | null>(null), [page, setPage] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!, fit = () => setSize((was) => (was?.w === el.clientWidth && was.h === el.clientHeight ? was : { w: el.clientWidth, h: el.clientHeight }));
    fit();
    const obs = new ResizeObserver(fit); obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => setPage(0), [open, at]);
  // On a phone the stage may be half behind the tabs. Whoever touches it wants all of it.
  const touched = useRef(false);
  useEffect(() => { if (touched.current) box.current?.scrollIntoView({ block: "nearest", behavior: still() ? "instant" : "smooth" }); touched.current = true; }, [open, at]);

  const w = size?.w ?? 0, h = size?.h ?? 0, wide = w >= WIDE, most = wide ? 6 : 4;
  // A hint is no use if the link it points at is not on the stage.
  const near = useMemo(() => { const all = hubs[at], first = all.slice(0, most); return hint && all.includes(hint.hub) && !first.includes(hint.hub) ? [...first.slice(0, most - 1), hint.hub] : first; }, [hubs, at, most, hint]);
  const cols = Math.max(4, Math.min(8, Math.floor(w / 84))), per = cols * 4;
  const crowd = useMemo(() => {
    if (open === null) return [];
    const first = [target ?? -1, hint?.company ?? -1].filter((c) => c !== at && web.h[open].m.includes(c));
    return [at, ...new Set([...first, ...web.h[open].m])].filter((c, i) => c !== at || i === 0);
  }, [open, at, target, hint, web]);
  const pages = Math.ceil(crowd.length / per);

  const { items, seats, mid } = useMemo(() => {
    const items: Item[] = [], mid = { x: w / 2, y: h / 2 - 14 };
    if (!w) return { items, seats: [], mid };
    if (open !== null) {
      const hub = web.h[open], list = crowd.slice(page * per, (page + 1) * per), rows = Math.ceil(list.length / cols), top = 62, tall = Math.min((h - top) / Math.max(rows, 1), wide ? 112 : 104), from = top + (h - top - rows * tall) / 2;
      list.forEach((c, i) => {
        const row = Math.floor(i / cols), here = Math.min(cols, list.length - row * cols), cell = w / cols;
        const sub = hub.p ? (hub.self !== undefined && hub.m[hub.self] === c ? "The owner" : `${hub.p[hub.m.indexOf(c)]}%`) : web.d[c] === null ? "" : `${web.d[c]! > 0 ? "+" : ""}${web.d[c]!.toFixed(1)}%`;
        items.push({ key: String(c), c, x: w / 2 + (i % cols - (here - 1) / 2) * cell, y: from + row * tall + 26, k: 1, as: "logo", tint: TINT[hub.k], i, name: Math.min(80, cell - 4), sub: wide ? sub : undefined, busy: c === at });
      });
      return { items, seats: [], mid };
    }
    const seats = clusterSeats(near.length, w, h), used = new Set([at]);
    items.push({ key: String(at), c: at, ...mid, k: wide ? 1.65 : 1.25, as: "logo", tint: "--mark", i: 0, busy: true });
    near.forEach((id, n) => {
      // Someone already standing in another circle comes after those who are not, and as a second tile.
      const hub = web.h[id], others = hub.m.filter((c) => c !== at), free = others.filter((c) => !used.has(c)), wanted = [target, ...(been ?? [])].filter((c): c is number => c !== undefined && free.includes(c)), list = [...new Set([...wanted.slice(0, 2), ...free, ...others])];
      const own = (c: number) => { const key = used.has(c) ? `${id}:${c}` : String(c); used.add(c); return key; };
      const faces = list.slice(0, 4), rest = list.slice(4, 4 + 14), g = wide ? 22 : 16, ring = wide ? 62 : 46;
      const spots = [[], [[0, 0]], [[-g, 0], [g, 0]], [[0, -g], [-g, g * 0.8], [g, g * 0.8]], [[-g, -g], [g, -g], [-g, g], [g, g]]][faces.length];
      faces.forEach((c, i) => { items.push({ key: own(c), c, x: seats[n].x + spots[i][0], y: seats[n].y + spots[i][1], k: (wide ? 38 : 28) / BOX, as: "logo", tint: TINT[hub.k], i: 4 + n * 2 + i }); });
      rest.forEach((c, i) => { const a = (i / rest.length) * Math.PI * 2 - Math.PI / 2; items.push({ key: own(c), c, x: seats[n].x + ring * Math.cos(a), y: seats[n].y + ring * Math.sin(a), k: (wide ? 8 : 7) / BOX, as: "dot", tint: TINT[hub.k], i: 6 + n * 2 + i }); });
    });
    return { items, seats, mid };
  }, [w, h, wide, web, at, open, near, crowd, page, per, cols, target, been]);

  // Those no longer needed shrink away instead of blinking out.
  const before = useRef<Item[]>([]), [gone, setGone] = useState<Item[]>([]);
  useLayoutEffect(() => {
    const now = new Set(items.map((i) => i.key)), left = before.current.filter((i) => !now.has(i.key));
    before.current = items;
    setGone(left);
    if (!left.length) return;
    const t = setTimeout(() => setGone([]), 260);
    return () => clearTimeout(t);
  }, [items]);

  const hub = open === null ? null : web.h[open], moves = hub ? hub.m.flatMap((c) => web.d[c] ?? []) : [], rose = moves.filter((d) => d > 0).length;
  return (
    <div ref={box} className={cn("relative h-[440px] scroll-mb-24 scroll-mt-20 select-none overflow-hidden sm:h-[520px]", className)}>
      {open === null && size && (
        <svg aria-hidden key={at} className="absolute inset-0 h-full w-full">
          {near.map((id, n) => threadDots(mid, seats[n], wide ? 48 : 38, wide ? 72 : 54, n % 2 ? 0.12 : -0.12).map((d, i) => (
            <circle key={`${n}-${i}`} cx={d.x} cy={d.y} r={wide ? 2 : 1.7} className="dot-in" style={{ fill: `rgb(var(${TINT[web.h[id].k]}))`, animationDelay: `${420 + n * 70 + i * 34}ms` }} />
          )))}
        </svg>
      )}
      {hub && (
        <div key={open} className="arrive absolute inset-x-0 top-0 flex items-center gap-2">
          <button type="button" onClick={() => onOpen(null)} aria-label={`Back to ${plain(web.n[at])}`} className="btn-ghost !min-h-11 !px-3"><ArrowLeft className="h-4 w-4" /></button>
          <span aria-hidden className="ml-1 h-3 w-3 shrink-0 rounded-full" style={{ background: `rgb(var(${TINT[hub.k]}))` }} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-semibold">{hubName(hub)}</p>
            <p className="truncate text-xs t-muted">{hub.about ?? sharing(hub)}{hub.k !== "owner" && moves.length > 3 && <span className="max-sm:hidden"> {rose} of {moves.length} rose in the last session.</span>}</p>
          </div>
          {pages > 1 && <button type="button" onClick={() => setPage((p) => (p + 1) % pages)} className="btn-ghost !min-h-11 shrink-0 !px-3 text-sm tabular-nums"><span className="sr-only">Page </span>{page + 1}/{pages}<ArrowRight className="h-4 w-4" /></button>}
        </div>
      )}

      {gone.map((it) => <Tile key={`gone-${it.key}`} it={{ ...it, name: undefined, sub: undefined }} web={web} leaving />)}
      {items.map((it) => (
        <Tile key={it.key} it={it} web={web} ring={it.c === target ? "target" : hint && open === hint.hub && it.c === hint.company ? "hint" : it.c === at ? "here" : been?.includes(it.c) ? "been" : undefined}
          onGo={open !== null && it.c !== at ? () => onGo(it.c) : undefined} />
      ))}

      {open === null && size && (
        <>
          <p key={`n${at}`} className="arrive pointer-events-none absolute w-36 -translate-x-1/2 text-center text-sm font-semibold leading-tight" style={{ left: mid.x, top: mid.y + (wide ? 49 : 38), marginLeft: -72, transform: "none", animationDelay: "260ms" }}><span className="line-clamp-2"><span className="box-decoration-clone rounded bg-card px-1">{plain(web.n[at])}</span></span></p>
          {near.map((id, n) => {
            const x = web.h[id], half = wide ? 88 : Math.min(74, seats[n].x), others = x.m.length - 1;
            return (
              <button key={`${at}-${id}`} type="button" onClick={() => onOpen(id)} aria-label={`${hubName(x)}, ${others} other ${others === 1 ? "company" : "companies"}`} className="group absolute flex flex-col items-center justify-end rounded-2xl text-center outline-offset-0"
                style={{ left: seats[n].x - half, top: seats[n].y - (wide ? 68 : 56), width: half * 2, height: wide ? 178 : 154 }}>
                <span aria-hidden className={cn("absolute top-0 h-28 w-28 rounded-full sm:h-[136px] sm:w-[136px] transition-colors group-hover:bg-fg/[0.05] group-active:bg-fg/[0.08]", hint?.hub === id && "border-2 border-mark")} />
                <span className="arrive relative max-w-full rounded bg-card px-1" style={{ animationDelay: `${520 + n * 70}ms` }}>
                  <span className="line-clamp-1 text-[13px] font-medium leading-tight group-hover:underline group-hover:underline-offset-4">{hubName(x)}</span>
                  <span className="mt-0.5 block text-xs leading-tight t-muted">{x.k === "owner" && x.self !== undefined && x.m[x.self] === at ? `owns part of ${others}` : `${others} more`}</span>
                </span>
              </button>
            );
          })}
        </>
      )}
      {size && open === null && !near.length && <p className="absolute inset-x-0 bottom-8 text-center text-sm t-mid">Nothing on file ties it to another company we cover.</p>}
    </div>
  );
}

function Tile({ it, web, ring, onGo, leaving }: { it: Item; web: Web; ring?: "target" | "hint" | "here" | "been"; onGo?: () => void; leaving?: boolean }) {
  const name = plain(web.n[it.c]), logo = it.as === "logo", d = web.d[it.c];
  return (
    <button
      type="button" disabled={!onGo} onClick={onGo} tabIndex={onGo ? 0 : -1} aria-hidden={!onGo} aria-label={`${name}${it.sub ? `, ${it.sub}` : ""}`}
      className={cn("web-tile absolute left-0 top-0 rounded-lg", leaving ? "is-leaving" : !it.name && !it.busy && "sway", !onGo && "pointer-events-none")}
      style={{ width: BOX, height: BOX, transform: `translate(${(it.x - BOX / 2).toFixed(1)}px, ${(it.y - BOX / 2).toFixed(1)}px) scale(${it.k.toFixed(3)})`, ["--n" as string]: it.i }}
    >
      {logo ? (
        <span className={cn("web-face block rounded-lg", (ring === "target" || ring === "hint" || ring === "here") && "outline outline-[3px] outline-offset-2 outline-mark", ring === "been" && "outline outline-2 outline-offset-2 outline-border-strong", ring === "hint" && "sway")}>
          <StockLogo symbol={web.s[it.c]} className="!h-12 !w-12 !rounded-lg" />
        </span>
      ) : <span className="block h-full w-full rounded-full" style={{ background: `rgb(var(${it.tint}))` }} />}
      {it.name && (
        <span className="arrive absolute left-1/2 top-full mt-1.5 text-center text-xs leading-[1.15]" style={{ width: it.name, marginLeft: -it.name / 2, animationDelay: `${200 + it.i * 14}ms` }}>
          <span className={cn("line-clamp-2", it.busy ? "t-muted" : "font-medium")}>{it.busy ? "You are here" : name}</span>
          {it.sub && !it.busy && <span className={cn("block tabular-nums", it.sub.endsWith("%") && /^[+-]/.test(it.sub) ? (d! > 0 ? "text-accent" : "text-danger") : "t-muted")}>{it.sub}</span>}
        </span>
      )}
    </button>
  );
}
