"use client";

// The end of every page, always the same piece: where this page sits on the way from the market
// to a decision, three tools that follow from it with what each one says today, and the company
// last looked at, ready to be taken into the next tool. Nothing here is asked for until it is near.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Activity, ArrowRight, BookOpen, Check, Eye, Scale, Search, type LucideIcon } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { useDesk } from "@/components/desk/useDesk";
import { learn, readLearnt } from "@/components/learner/store";
import { MENU } from "@/components/nav-items";
import { StockLogo } from "@/components/StockLogo";
import { readRecent, type Recent } from "@/components/stock/SinceLastVisit";
import { Faces } from "@/components/ui/Visuals";
import { readYou } from "@/components/you/store";
import type { DeskRow } from "@/lib/desk";
import { DEEPER, FEATURES, NEXT, PATH, stageOf, type FeatureId, type PageId, type StageId } from "@/lib/journeys";
import { COUNTS, note, type Learnt } from "@/lib/learner";
import { stepsFor } from "@/lib/steps";
import { deeperSoFar, favourites, opened, readUsage, triedSoFar, wentDeeper } from "@/lib/usage";
import { nextStop } from "@/lib/you-made";
import { cn } from "@/lib/utils";

/** One card. Left out, `says` and `art` are filled with the tool's own reading today. */
export type StepCard = { tool: FeatureId; why: string; title?: string; href?: string; says?: string; art?: React.ReactNode; /** A word on why it is here, in place of "Not tried yet". */ mark?: string };

const STAGE: Record<StageId, LucideIcon> = { market: Activity, find: Search, read: BookOpen, weigh: Scale, keep: Eye };
const hrefOf = (id: FeatureId) => FEATURES.find((f) => f.id === id)!.href;
/** What a tool is for, as the menu says it. */
const aboutOf = (id: FeatureId) => MENU.flatMap((g) => g.items).find((i) => i.href === hrefOf(id))?.desc ?? "A tool you use often";
/** Tools that can stand in for one that is always passed over: not those that need a login or a company. */
const SPARE = FEATURES.map((f) => f.id).filter((id) => !["stock", "watchlist", "alerts", "you", "today"].includes(id));

/** The tools that take one company with them. */
const TAKE: { label: string; at: string; href: (s: string) => string }[] = [
  { label: "Its page", at: "/stock/", href: (s) => `/stock/${s}` },
  { label: "Beside its peers", at: "", href: (s) => `/stock/${s}#peers` },
  { label: "What the price expects", at: "/tools/priced-in", href: (s) => `/tools/priced-in?symbol=${s}` },
  { label: "If you had invested", at: "/tools/returns", href: (s) => `/tools/returns?s=${s}` },
  { label: "Lists it is on", at: "/scans/match", href: (s) => `/scans/match?symbol=${s}` },
  { label: "In the news", at: "/news", href: (s) => `/news?stock=${s}` },
  { label: "Set an alert", at: "/alerts", href: (s) => `/alerts?symbol=${s}` },
];

export function NextSteps({ page, company, cards, title = "Where to go next", className }: { page: PageId; /** The company this page is about. */ company?: Recent | null; /** Cards made for this page, in place of the usual three. */ cards?: StepCard[]; title?: string; className?: string }) {
  const path = usePathname() ?? "/", box = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [me, setMe] = useState<{ tried: FeatureId[]; deeper: string[]; settled: boolean; round: FeatureId | null; learnt: Learnt; at: number } | null>(null);
  const desk = useDesk(false, near && !cards), tool = FEATURES.find((f) => f.id === page)?.id;

  useEffect(() => { setMe({ tried: opened(path), deeper: deeperSoFar(), settled: !!tool && favourites(readUsage()).includes(tool), round: nextStop(readYou().path, tool, Date.now()), learnt: readLearnt(), at: Date.now() }); }, [path, tool]);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); obs.disconnect(); } }, { rootMargin: "500px" });
    if (box.current) obs.observe(box.current);
    return () => obs.disconnect();
  }, []);

  // The usual three, giving way to where this person really goes (lib/steps.ts).
  const steps: StepCard[] = cards ?? stepsFor(NEXT[page], { here: tool, round: me?.round, learnt: me?.learnt ?? null, now: me?.at ?? 0, all: SPARE, why: aboutOf }).map((s) => ({ tool: s.to, why: s.why, mark: s.mark }));
  // Cards that were in view and left alone count a little against themselves, so one nobody takes makes way in time.
  const list = useRef<HTMLUListElement>(null), names = steps.map((s) => s.tool).join();
  useEffect(() => {
    let since = 0, seen = 0, took = "";
    const el = list.current, look = new IntersectionObserver(([e]) => { if (e.isIntersecting) since = Date.now(); else if (since) { seen += Date.now() - since; since = 0; } }, { threshold: 0.6 });
    const click = (e: Event) => { took = (e.target as Element).closest<HTMLElement>("[data-tool]")?.dataset.tool ?? took; };
    if (el) { look.observe(el); el.addEventListener("click", click); }
    return () => {
      look.disconnect(); el?.removeEventListener("click", click);
      if (seen + (since ? Date.now() - since : 0) > 1500) learn((l) => names.split(",").filter((t) => t && t !== took).reduce((all, t) => note(all, t as FeatureId, COUNTS.passedBy, Date.now()), l));
    };
  }, [names]);
  return (
    <nav ref={box} aria-label={title} className={cn("mt-8", className)}>
      <h2 className="t-h2">{title}</h2>
      <ul ref={list} className={cn("swipe mt-3 grid gap-3 sm:grid-cols-3", steps.length > 3 && "sm:grid-cols-2 lg:grid-cols-3")}>
        {steps.map((s, i) => <Card key={s.tool + i} step={s} i={i} live={cards ? null : desk?.[s.tool]} fresh={!!me && !me.tried.includes(s.tool)} />)}
      </ul>
      {me?.settled && tool && (
        <Row label={<>More from {LOOKS[tool].name.toLowerCase()}</>}>
          {DEEPER[tool].map((d) => <Link key={d.href + d.label} href={d.href} prefetch={false} title={d.why} onClick={() => wentDeeper(d.href)} className="pill">{me.deeper.includes(d.href) && <Check aria-label="Tried" className="h-3.5 w-3.5 text-mark" strokeWidth={3} />}{d.label}</Link>)}
        </Row>
      )}
      <InHand company={company} path={path} />
      <FiveSteps here={stageOf(page)} tried={me?.tried ?? null} className="mt-4" />
    </nav>
  );
}

function Card({ step, i, live, fresh }: { step: StepCard; i: number; live?: { says: string; rows: DeskRow[] } | null; fresh: boolean }) {
  const look = LOOKS[step.tool], says = step.says ?? live?.says, art = step.art ?? (live && <Glimpse rows={live.rows} />);
  return (
    <li data-tool={step.tool} className="tile-in" style={{ ["--i" as string]: i * 1.5 }}>
      <Link href={step.href ?? hrefOf(step.tool)} style={{ ["--tint" as string]: `var(${look.tint})` }} className="card group flex h-full flex-col p-4">
        <span className="flex items-center gap-3">
          <span aria-hidden className="icon-tile"><look.icon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1 text-sm font-semibold">{step.title ?? look.name}{(step.mark || fresh) && <span className="block text-xs font-normal t-muted">{step.mark ?? "Not tried yet"}</span>}</span>
          <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
        </span>
        <span className="mt-2.5 block text-sm leading-snug t-mid">{step.why}</span>
        <span className="mt-auto block pt-3"><span className="flex min-h-[52px] items-center gap-3 border-t border-hairline pt-3 text-xs leading-snug t-muted">
          <span className="line-clamp-2 min-w-0 flex-1">{says}</span>{art}
        </span></span>
      </Link>
    </li>
  );
}

/** A tool's reading today as a drawing small enough for a card: a line, some faces or a few moves. */
function Glimpse({ rows }: { rows: DeskRow[] }) {
  const line = rows[0]?.line, faces = rows[0]?.faces ?? [...new Set(rows.flatMap((r) => r.symbol ?? []))].slice(0, 4), moves = rows.flatMap((r) => (r.move === undefined ? [] : [r.move])).slice(0, 5);
  const shares = rows.map((r) => /^(\d+)%$/.exec(r.value ?? "")?.[1]).filter(Boolean).map(Number).slice(0, 4);
  if (line && line.length > 2) {
    const lo = Math.min(...line), span = Math.max(...line) - lo || 1;
    return <svg aria-hidden viewBox="0 0 72 30" className="h-[30px] w-[72px] shrink-0"><path d={line.map((v, i) => `${i ? "L" : "M"}${(2 + (i / (line.length - 1)) * 68).toFixed(1)} ${(27 - ((v - lo) / span) * 24).toFixed(1)}`).join("")} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="line-in stroke-[rgb(var(--tint))]" /></svg>;
  }
  if (moves.length > 2 && !rows[0].symbol) {
    const top = Math.max(...moves.map(Math.abs), 0.01);
    return <span aria-hidden className="flex h-[30px] w-[60px] shrink-0 gap-1">{moves.map((m, i) => <span key={i} className="relative flex-1"><span className={cn("col-in absolute inset-x-0", m >= 0 ? "bottom-1/2 rounded-t-[2px] bg-accent" : "from-top top-1/2 rounded-b-[2px] bg-danger")} style={{ ["--i" as string]: i, height: `${Math.max(6, (Math.abs(m) / top) * 50)}%` }} /></span>)}</span>;
  }
  if (shares.length > 1) return <span aria-hidden className="flex w-[60px] shrink-0 flex-col gap-1">{shares.map((v, i) => <span key={i} className="block h-1.5 rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-[rgb(var(--tint))]" style={{ width: `${v}%` }} /></span>)}</span>;
  return faces.length ? <Faces symbols={faces} className="shrink-0" /> : null;
}

/** A name, then choices. On a phone the choices slide sideways. */
function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="flex min-w-0 items-center gap-2 text-sm font-medium">{label}</span>
      <div className="-mx-4 flex max-w-[100vw] gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">{children}</div>
    </div>
  );
}

/** The company in hand. It is the page's own, the one in the address, or the last one looked at; the others are a tap away. */
function InHand({ company, path }: { company?: Recent | null; path: string }) {
  const [all, setAll] = useState<Recent[]>(company ? [company] : []);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), asked = (q.get("symbol") ?? q.get("s") ?? q.get("stock") ?? "").split(",")[0].toUpperCase();
    const seen = readRecent(), first = company ?? seen.find((r) => r.symbol === asked);
    setAll([...(first ? [first] : []), ...seen.filter((r) => r.symbol !== first?.symbol)].slice(0, 5));
    setAt(0);
  }, [company?.symbol, path]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = all[at];
  if (!now) return null;
  const s = encodeURIComponent(now.symbol);
  return (
    <Row label={<>
      <span className="flex items-center gap-1">{all.map((r, i) => (
        <button key={r.symbol} type="button" onClick={() => setAt(i)} aria-pressed={i === at} aria-label={`Take ${r.name} with you`} title={r.name} className={cn("flex h-10 w-10 items-center justify-center rounded-full border-2 transition-[border-color,opacity]", i === at ? "border-mark" : "border-transparent opacity-60 hover:opacity-100")}><StockLogo symbol={r.symbol} size="xs" /></button>
      ))}</span>
      <span className="max-w-52 truncate">{now.name}</span>
    </>}>
      {TAKE.filter((t) => (t.label === "Its page" ? path !== `/stock/${now.symbol}` && path !== `/stock/${s}` : !t.at || !path.startsWith(t.at))).map((t) => <Link key={t.label} href={t.href(s)} prefetch={false} className="pill">{t.label}</Link>)}
    </Row>
  );
}

/** From the market to a decision in five steps. Marigold is where you are; a filled dot is a tool already tried. */
export function FiveSteps({ here = null, tried: given, className }: { here?: StageId | null; /** Read from this browser when left out. */ tried?: FeatureId[] | null; className?: string }) {
  const [read, setRead] = useState<FeatureId[] | null>(null), tried = given === undefined ? read : given;
  useEffect(() => { if (given === undefined) setRead(triedSoFar()); }, [given]);
  const done = tried?.filter((t) => FEATURES.some((f) => f.id === t)).length ?? 0;
  return (
    <div className={cn("card px-2 py-3.5 sm:px-5", className)}>
      <ol className="grid grid-cols-5">
        {PATH.map((s, i) => {
          const Icon = STAGE[s.id], on = s.id === here, next = s.tools.find((t) => !tried?.includes(t)) ?? s.tools[0];
          return (
            <li key={s.id} className="relative">
              {i > 0 && <span aria-hidden className="bar-in absolute right-[calc(50%+20px)] top-[19px] h-0.5 w-[calc(100%-40px)] bg-border" style={{ ["--i" as string]: i * 3 }} />}
              <Link href={hrefOf(next)} prefetch={false} aria-current={on ? "step" : undefined} title={s.tools.map((t) => LOOKS[t].name).join(", ")} className="group relative flex flex-col items-center text-center">
                <span aria-hidden className={cn("flex h-10 w-10 items-center justify-center rounded-full border-2 bg-card", on ? "border-mark text-mark" : "border-border t-mid group-hover:border-border-strong")}><Icon className="h-[18px] w-[18px]" /></span>
                <span className="mt-1.5 text-sm font-medium">{s.name}</span>
                <span className="hidden text-xs t-muted sm:block">{on ? "You are here" : s.does}</span>
                <span aria-hidden className="mt-1.5 flex max-w-[46px] flex-wrap justify-center gap-1 sm:max-w-none">{s.tools.map((t) => <span key={t} className={cn("h-1.5 w-1.5 rounded-full", tried?.includes(t) ? "bg-mark" : "bg-border")} />)}</span>
                <span className="sr-only">Opens {LOOKS[next].name}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 min-h-4 text-center text-xs t-muted">{done === 0 ? <>{FEATURES.length} free tools in five steps. Start anywhere.</> : done < FEATURES.length ? <>{done} of {FEATURES.length} tools tried. A step opens one you have not.</> : <>You have tried all {FEATURES.length} tools.</>}</p>
    </div>
  );
}
