"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, ChartNoAxesColumn, Grid2x2, Layers, ListFilter, MessagesSquare, PenLine, PiggyBank, Search, Sparkles, Users, X, type LucideIcon } from "lucide-react";
import { Sparkline } from "@/components/charts/Sparkline";
import { MENU } from "@/components/nav-items";
import { FollowStar } from "@/components/saved/FollowStar";
import { onOpenSearch } from "@/components/search-open";
import { StockLogo } from "@/components/StockLogo";
import { forgetRecent, readRecent, type Recent } from "@/components/stock/SinceLastVisit";
import { useBackCloses, useDismiss } from "@/lib/hooks/useDismiss";
import type { FeatureId } from "@/lib/journeys";
import { NSE_SYMBOLS, type SymbolEntry } from "@/lib/nse-symbols";
import type { Place, SearchStart } from "@/lib/search-start";
import { triedSoFar } from "@/lib/usage";
import { cn, formatPct } from "@/lib/utils";

/** Names people type that the exchange does not use. */
const NICKNAMES: Record<string, string> = { hul: "HINDUNILVR", "l&t": "LT", ril: "RELIANCE", airtel: "BHARTIARTL", zomato: "ETERNAL", policybazaar: "POLICYBZR", "d-mart": "DMART", sbi: "SBIN", "tata motors": "TMPV", mahindra: "M&M", "jio financial": "JIOFIN" };

const QUESTIONS: { q: string; to: FeatureId; href: string; icon: LucideIcon; tint: string }[] = [
  { q: "What did managements promise?", to: "concalls", href: "/concalls", icon: MessagesSquare, tint: "--t-sea" },
  { q: "Which sectors lead now?", to: "rotation", href: "/rotation", icon: Grid2x2, tint: "--t-sky" },
  { q: "Whose profit really grew?", to: "results", href: "/results", icon: ChartNoAxesColumn, tint: "--t-sun" },
  { q: "Which charts look like mine?", to: "shapes", href: "/shapes", icon: PenLine, tint: "--t-plum" },
  { q: "What are big investors buying?", to: "investors", href: "/investors", icon: Users, tint: "--t-sea" },
  { q: "Did my fund beat its index?", to: "funds", href: "/funds", icon: PiggyBank, tint: "--t-sea" },
  { q: "What is on today's lists?", to: "scans", href: "/scans", icon: ListFilter, tint: "--t-clay" },
  { q: "Which themes are moving?", to: "themes", href: "/themes", icon: Layers, tint: "--t-sun" },
];

/** How well a name fits what was typed. Zero is no match. */
function fit(typed: string, name: string, symbol = ""): number {
  if (symbol && symbol === typed) return 1000;
  if (symbol.startsWith(typed)) return 800;
  if (name.startsWith(typed)) return 600;
  if (name.includes(` ${typed}`)) return 500;
  if (symbol.includes(typed)) return 400;
  if (name.includes(typed)) return 200;
  const parts = typed.split(/\s+/);
  return parts.length > 1 && parts.every((p) => name.includes(p)) ? 100 : 0;
}
const best = <T,>(list: T[], score: (x: T) => number, most: number) =>
  list.map((x) => ({ x, s: score(x) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, most).map((r) => r.x);

const PAGES: { label: string; desc?: string; href: string; also?: string }[] = MENU.flatMap((g) => g.items);
let kept: Promise<SearchStart | null> | null = null;
/** Fetched when the box is first opened, once a visit. */
const load = () => (kept ??= fetch("/api/search/start").then((r) => (r.ok ? r.json() : null)).then((b) => b?.data ?? null).catch(() => null).then((d) => { if (!d) kept = null; return d; }));

export function StockSearch({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [start, setStart] = useState<SearchStart | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [group, setGroup] = useState<"main" | "sectors">("main");
  const [questions, setQuestions] = useState(QUESTIONS.slice(0, 4));
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const typed = q.trim().toLowerCase();
  const [funds, setFunds] = useState<{ id: string; n: string; h: string }[]>([]);
  // Funds are a list of their own, asked for only once somebody types.
  useEffect(() => {
    if (typed.length < 3) { setFunds([]); return; }
    let on = true;
    const t = setTimeout(async () => {
      const { fits, loadFunds } = await import("@/components/funds/store"), all = await loadFunds(), words = typed.split(/\s+/).filter((w) => !/^(mutual|fund|funds|mf)$/.test(w));
      if (on) setFunds(all && words.length ? best(all.funds, (f) => fits(f, words), 4) : []);
    }, 200);
    return () => { on = false; clearTimeout(t); };
  }, [typed]);
  const found = useMemo(() => {
    if (!typed) return null;
    const nick = NICKNAMES[typed];
    return {
      stocks: best(NSE_SYMBOLS, (s: SymbolEntry) => (s.symbol === nick ? 1100 : fit(typed, s.name.toLowerCase(), s.symbol.toLowerCase())), 6),
      places: typed.length < 2 ? [] : best<Place>(start?.places ?? [], (p) => fit(typed, p.label.toLowerCase().replace(/^nifty (india )?/, "")) || fit(typed, p.label.toLowerCase()) || (p.words?.toLowerCase().includes(typed) ? 50 : 0), 4),
      pages: typed.length < 2 ? [] : best(PAGES, (p) => fit(typed, p.label.toLowerCase()) || (p.also?.split(" ").some((w) => w.startsWith(typed)) ? 60 : typed.length > 3 && p.desc?.toLowerCase().includes(typed) ? 50 : 0), 3),
    };
  }, [typed, start]);

  const show = useCallback(() => {
    setOpen(true);
    setRecent(readRecent());
    const tried = triedSoFar();
    // Tools this person has not opened yet come first.
    setQuestions([...QUESTIONS].sort((a, b) => Number(tried.includes(a.to)) - Number(tried.includes(b.to))).slice(0, 4));
    load().then(setStart);
  }, []);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(boxRef, open, close, { escape: false });
  useBackCloses(open, close);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const at = document.activeElement as HTMLElement | null;
      const typing = at?.tagName === "INPUT" || at?.tagName === "TEXTAREA" || at?.isContentEditable;
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // From the bar at the foot of a phone, and from pages that ask for a company.
  useEffect(() => onOpenSearch(() => { inputRef.current?.focus(); show(); }), [show]);

  // While typing the best match is picked already. An empty box picks nothing until an arrow is pressed.
  useEffect(() => setActive(typed ? 0 : -1), [typed, open]);

  // Every link in the panel is numbered in reading order, so the arrow keys work in both states.
  const links = () => [...(panelRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-go]") ?? [])];
  useEffect(() => {
    if (!open) return;
    links().forEach((a, i) => {
      a.id = `${id}-${i}`;
      a.toggleAttribute("data-on", i === active);
      if (i === active) a.scrollIntoView({ block: "nearest" });
    });
  });

  function leave() {
    setQ("");
    setOpen(false);
    inputRef.current?.blur();
  }
  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) show(); setActive((i) => Math.min(i + 1, links().length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, typed ? 0 : -1)); }
    else if (e.key === "Enter") { const a = links()[active]; if (a) { e.preventDefault(); router.push(a.getAttribute("href")!); leave(); } }
    else if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
  }

  const row = "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm hover:bg-bg-2 data-[on]:bg-bg-2";
  const go = { "data-go": true, onClick: leave, prefetch: false } as const;
  const markets = start?.[group] ?? [];
  const words = typed.split(/\s+/).length > 2 || (found && !found.stocks.length && typed.length > 3);

  return (
    <div ref={boxRef} className={cn("relative", compact ? "w-full" : "w-full md:w-72", compact && ["max-sm:absolute max-sm:inset-0 max-sm:z-10 max-sm:bg-bg max-sm:px-4 max-sm:py-1.5 max-sm:transition-opacity max-sm:duration-150", !open && "max-sm:pointer-events-none max-sm:opacity-0"])}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={q}
          onChange={(e) => { setQ(e.target.value); if (!open) show(); }}
          onFocus={show}
          onClick={() => { if (!open) show(); }}
          onKeyDown={onKeyDown}
          placeholder="Search stocks, funds…"
          aria-label="Search stocks, funds, indices, lists and tools"
          className={cn("h-10 w-full rounded-full border border-border bg-card pl-9 text-sm outline-none placeholder:text-muted focus:border-border-strong [&::-webkit-search-cancel-button]:hidden", q || open ? "pr-11" : "pr-3 md:pr-10")}
        />
        {q || open ? (
          // On a phone the list covers the page, so an empty box has a way to close it too.
          <button type="button" onClick={() => { if (q) { setQ(""); inputRef.current?.focus(); } else leave(); }} className={cn("absolute right-0 top-0 grid h-10 w-11 max-sm:h-11 place-items-center rounded-full text-muted hover:text-fg", !q && "sm:hidden")} aria-label={q ? "Clear search" : "Close search"}>
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border px-1.5 text-mini text-muted md:inline-block">/</kbd>
        )}
      </div>

      {open && (
        <div
          ref={panelRef}
          id={`${id}-panel`}
          className="z-50 overflow-y-auto overscroll-contain bg-card max-sm:fixed max-sm:inset-x-0 max-sm:bottom-[var(--keys,0px)] max-sm:top-14 max-sm:border-t max-sm:border-border max-sm:pb-[calc(5rem+var(--safe-b))] sm:absolute sm:left-0 sm:top-full sm:mt-2 sm:max-h-[min(80vh,720px)] sm:w-[min(640px,calc(100vw-3rem))] sm:rounded-2xl sm:border sm:border-border sm:shadow-pop"
        >
          {found ? (
            <div className="p-2">
              {found.stocks.map((s) => (
                <div key={s.symbol} className="flex items-center">
                  <Link {...go} href={`/stock/${encodeURIComponent(s.symbol)}`} className={cn(row, "min-w-0 flex-1")}>
                    <StockLogo symbol={s.symbol} size="sm" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.name}</span><span className="block truncate text-xs t-muted">{s.symbol} · {s.sector}</span></span>
                  </Link>
                  <FollowStar symbol={s.symbol} exchange={s.exchange} />
                </div>
              ))}
              {(found.stocks.length > 3 ? funds.slice(0, 2) : funds).map((f) => (
                <Link key={f.id} {...go} href={`/funds/${f.id}`} className={row}>
                  <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bg-2"><PiggyBank className="h-4 w-4 t-mid" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.n}</span><span className="block truncate text-xs t-muted">Mutual fund · {f.h}</span></span>
                  <ArrowRight className="h-4 w-4 t-muted" />
                </Link>
              ))}
              {[...found.places.map((p) => ({ ...p, kind: p.kind as string })), ...found.pages.filter((p) => !found.places.some((x) => x.href === p.href)).map((p) => ({ label: p.label, href: p.href, kind: "Page" }))].map((p) => (
                <Link key={p.href} {...go} href={p.href} className={row}>
                  <span className="min-w-0 flex-1 truncate font-medium">{p.label}</span><span className="chip">{p.kind}</span>
                </Link>
              ))}
              {words && (
                <Link {...go} href={`/screener?ask=${encodeURIComponent(q.trim().slice(0, 200))}`} className={row}>
                  <Sparkles className="h-4 w-4 t-muted" /><span className="min-w-0 flex-1"><span className="block font-medium">Find companies that fit these words</span><span className="block truncate text-xs t-muted">{q.trim()}</span></span>
                </Link>
              )}
              {!words && !funds.length && !found.stocks.length && !found.places.length && !found.pages.length && <p className="px-2.5 py-4 text-sm t-muted">Nothing is named “{q.trim()}”. Keep typing, or try the company&apos;s full name.</p>}
            </div>
          ) : (
            <div className="space-y-5 p-4">
              {recent.length > 0 && (
                <section>
                  <Head title="Where you left off"><button type="button" onClick={() => { forgetRecent(); setRecent([]); }} className="text-xs t-muted hover:text-fg">Clear</button></Head>
                  <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                    {recent.slice(0, 6).map((r) => <Link key={r.symbol} {...go} href={`/stock/${encodeURIComponent(r.symbol)}`} title={r.name} className="pill !pl-1 data-[on]:border-brand"><StockLogo symbol={r.symbol} size="xs" />{r.symbol}</Link>)}
                  </div>
                </section>
              )}
              <section>
                <Head title="Past month">
                  <div className="seg">{(["main", "sectors"] as const).map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{g === "main" ? "Indices" : "Sectors"}</button>)}</div>
                </Head>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {markets.length ? markets.map((m) => (
                    <Link key={m.href} {...go} href={m.href} className="min-w-0 rounded-xl border border-border p-2.5 hover:border-border-strong data-[on]:border-brand">
                      <span className="block truncate text-xs t-mid">{m.name}</span>
                      <span className={cn("block text-sm font-semibold tabular-nums", m.move >= 0 ? "text-accent" : "text-danger")}>{formatPct(m.move)}</span>
                      <span aria-hidden className="mt-1.5 block [&>svg]:w-full"><Sparkline points={m.closes} width={120} height={30} /></span>
                    </Link>
                  )) : [0, 1, 2, 3].map((i) => <span key={i} className="h-[92px] rounded-xl shimmer" />)}
                </div>
              </section>
              {start && start.traded.length > 0 && (
                <section>
                  <Head title="Most money traded" note={start.day ? new Date(start.day).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" }) : undefined} />
                  <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                    {start.traded.map((t, i) => (
                      <Link key={t.symbol} {...go} href={`/stock/${encodeURIComponent(t.symbol)}`} title={t.name} className="pill data-[on]:border-brand">
                        <span className="text-xs tabular-nums t-muted">{i + 1}</span><span className="text-fg">{t.symbol}</span>
                        {t.move !== null && <span className={cn("text-xs tabular-nums", t.move >= 0 ? "text-accent" : "text-danger")}>{formatPct(t.move)}</span>}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              <section>
                <Head title="Or start with a question" />
                <div className="grid gap-2 sm:grid-cols-2">
                  {questions.map((x) => (
                    <Link key={x.href} {...go} href={x.href} style={{ ["--tint" as string]: `var(${x.tint})` }} className="flex items-center gap-3 rounded-xl border border-border p-2.5 text-sm font-medium hover:border-border-strong data-[on]:border-brand">
                      <span aria-hidden className="icon-tile !h-9 !w-9"><x.icon className="h-4 w-4" /></span>{x.q}
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          )}
          <p className="hidden items-center gap-3 border-t border-border px-4 py-2 text-xs t-muted sm:flex">
            <span><kbd>↑↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span><span className="ml-auto">What you open is remembered on this device only</span>
          </p>
        </div>
      )}
    </div>
  );
}

function Head({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return <div className="mb-2 flex min-h-7 items-center justify-between gap-3"><h3 className="text-sm font-semibold">{title}{note && <span className="ml-2 text-xs font-normal t-muted">{note}</span>}</h3>{children}</div>;
}
