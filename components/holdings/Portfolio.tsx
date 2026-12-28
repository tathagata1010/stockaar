"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Eye, EyeOff, Stethoscope } from "lucide-react";
import { DotStage } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { AddFile } from "@/components/holdings/AddFile";
import { Money } from "@/components/holdings/Money";
import { COVER, HeldRows, SoldRows } from "@/components/holdings/Rows";
import { hasAny, keep, rupees, signed, today, useBook, useHidden, useSaved } from "@/components/holdings/store";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { Tabbed, type TabItem } from "@/components/ui/Tabbed";
import { MoveList } from "@/components/ui/Visuals";
import { asHive } from "@/lib/dots";
import { notesFor } from "@/lib/holdings/looks";
import { NOTHING, type Book, type Saved } from "@/lib/holdings/types";
import { workOut, type Worked } from "@/lib/holdings/work";
import { usePulse } from "@/lib/live";
import { cn, formatPct } from "@/lib/utils";

const tone = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");
const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function Portfolio() {
  const saved = useSaved(), any = hasAny(saved), { book, again } = useBook(any), pulse = usePulse();
  const w = useMemo(() => (any && book ? workOut(saved, book, (s) => pulse?.stocks[s], today()) : null), [any, saved, book, pulse]);
  if (!saved || (any && book === undefined)) return <div className="h-[560px] rounded-lg shimmer" />;
  if (!any) return <Empty saved={saved} />;
  if (!book || !w) return <div className="card p-6 text-sm"><p>Prices did not load, so there is nothing to value your holdings with. They are still kept on this device.</p><button type="button" onClick={again} className="btn-brand mt-4 !min-h-11">Try again</button></div>;
  return <Filled saved={saved} book={book} w={w} />;
}

function Empty({ saved }: { saved: Saved }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card order-last flex min-w-0 flex-col p-4 sm:p-6 lg:order-first">
        <DotStage scene="wait" alive place={(W, H) => asHive(100, W, H, (i) => (["d1", "d2", "d3", "d4"] as const)[Math.floor(i / 25)])} className="h-[190px] sm:h-[250px]" />
        <h2 className="mt-4 t-h2">Your money, as a hundred dots</h2>
        <ul className="mt-3 space-y-2.5 text-sm leading-relaxed t-mid">
          {["Your real yearly return, and what the same money would have made in the Nifty 50", "Which two or three companies made most of the gain", "Splits, bonuses and changed names are put right, so old trades still add up", "What happened to a share after you sold it"].map((x) => <li key={x} className="flex gap-2.5"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-mark" />{x}</li>)}
        </ul>
      </section>
      <section className="card min-w-0 p-4 sm:p-6"><AddFile saved={saved} first /></section>
    </div>
  );
}

function Filled({ saved, book, w }: { saved: Saved; book: Book; w: Worked }) {
  const [hidden, flip] = useHidden(), notes = useMemo(() => notesFor(w, book), [w, book]);
  const grew = w.holdings.flatMap((h) => { const e = book.stocks[h.s]?.e; return e === null || e === undefined ? [] : [{ label: h.n, href: `/stock/${encodeURIComponent(h.s)}#financials`, move: Math.max(-300, Math.min(300, e)), symbol: h.s }]; }).sort((a, b) => b.move - a.move), up = grew.filter((g) => g.move > 0).length;
  const ends = grew.length > 6 ? [...grew.slice(0, 3), ...grew.slice(-3)] : grew;
  const tabs: TabItem[] = [
    { id: "held", label: "What you hold", count: w.holdings.length, content: <HeldRows list={w.holdings} unknown={w.unknown} book={book} hidden={hidden} /> },
    { id: "look", label: "Worth a look", count: notes.length, content: (
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title={notes.length ? "Facts to know, not advice" : "Nothing stands out"} lead={notes.length ? undefined : "None of your holdings is on a caution list, and no company or sector holds too much of your money."}>
          {notes.length > 0 && <Notes list={notes} />}
        </Panel>
        {grew.length > 0 && <Panel title={`Profit grew at ${up} of your ${grew.length} ${grew.length === 1 ? "company" : "companies"}`} lead={grew.length > 6 ? "Their latest quarter against a year ago: the three best and the three worst" : "Their latest quarter against a year ago"}><MoveList items={ends} /></Panel>}
      </div>
    ) },
    ...(w.sold.length ? [{ id: "sold", label: "What you sold", count: w.sold.length, content: <SoldRows list={w.sold} made={w.made} hidden={hidden} /> }] : []),
    { id: "files", label: "Your files", content: <Files saved={saved} w={w} /> },
  ];
  return (
    <>
      {saved.sample && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <p><span className="font-medium">This is a made-up example.</span> <span className="t-mid">Add your own file and it takes its place.</span></p>
          <button type="button" onClick={() => keep(NOTHING)} className="btn-brand !min-h-11 max-sm:w-full">Add my own</button>
        </div>
      )}
      <div className="card grid min-w-0 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm t-muted">Worth now</p>
              {hidden ? <p className="text-3xl font-semibold tabular-nums sm:text-4xl">{COVER}</p> : <Roll value={w.value} text={rupees(w.value)} tint className="block text-3xl font-semibold tabular-nums sm:text-4xl" />}
              <p className="mt-1 text-sm"><Roll value={w.today} text={hidden ? formatPct(w.todayPct) : `${signed(w.today)} (${formatPct(w.todayPct)})`} className={cn("font-medium tabular-nums", tone(w.today))} /> <span className="t-muted">in the latest session</span></p>
            </div>
            <button type="button" onClick={flip} aria-pressed={hidden} aria-label={hidden ? "Show amounts" : "Hide amounts"} className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full t-muted hover:bg-bg-2 hover:text-fg">{hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-hairline pt-4">
            <Figure label="Above cost" value={formatPct(w.gainPct)} tint={tone(w.gain)} note={hidden ? "" : signed(w.gain)} />
            <Figure label="A year" value={w.yearly === null ? "–" : formatPct(w.yearly)} tint={w.yearly === null ? "t-muted" : tone(w.yearly)} note={w.yearly === null ? (saved.trades.length ? "Needs a year" : "Needs your trades") : "before dividends"} />
            <Figure label="Dividends" value={hidden ? COVER : rupees(w.income)} note={w.cost > 0 ? `a year, ${((w.income / w.cost) * 100).toFixed(1)}% of cost` : "a year"} />
          </dl>
          {w.nifty ? <Against n={w.nifty} covers={w.covers} hidden={hidden} /> : !saved.trades.length && <p className="mt-5 border-t border-hairline pt-4 text-sm leading-relaxed t-mid">Add your trade file as well, under <a href="#files" className="font-medium text-fg underline underline-offset-4">Your files</a>, to see your yearly return and how the same money would have done in the Nifty 50.</p>}
        </div>
        <Money w={w} />
      </div>
      <div className="mt-6"><Tabbed label="Your portfolio" items={tabs} /></div>
      <Link href="/tools/doctor?from=portfolio" style={{ ["--tint" as string]: "var(--t-plum)" }} className="card group mt-4 flex items-center gap-3 p-4">
        <span aria-hidden className="icon-tile"><Stethoscope className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">Have the Portfolio Doctor read these</span><span className="block text-sm t-muted">A score, and the two or three things that matter, in plain words</span></span>
        <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
      </Link>
    </>
  );
}

function Figure({ label, value, note, tint }: { label: string; value: string; note?: string; tint?: string }) {
  return <div className="min-w-0"><dt className="text-sm t-muted">{label}</dt><dd><span className={cn("block truncate text-lg font-semibold tabular-nums sm:text-xl", tint)}>{value}</span><span className="block text-xs leading-snug t-muted">{note}</span></dd></div>;
}

/** The same money, on the same days, in the Nifty. */
function Against({ n, covers, hidden }: { n: NonNullable<Worked["nifty"]>; covers: Worked["covers"]; hidden: boolean }) {
  const most = Math.max(Math.abs(n.yours), Math.abs(n.its), 1), ahead = n.yours - n.its, pct = (v: number) => formatPct((v / n.put) * 100);
  return (
    <div className="mt-5 border-t border-hairline pt-4">
      <h2 className="t-h3">{Math.abs(ahead) < n.put * 0.01 ? "About the same as the Nifty 50" : `${hidden ? "" : `${rupees(Math.abs(ahead))} `}${ahead > 0 ? "ahead of" : "behind"} the Nifty 50`.replace(/^./, (c) => c.toUpperCase())}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {[{ name: "Yours", v: n.yours, bar: "bg-brand" }, { name: "Nifty 50", v: n.its, bar: "bg-border-strong" }].map((r) => (
          <li key={r.name} className="grid grid-cols-[64px_minmax(0,1fr)_92px] items-center gap-3">
            <span className="t-mid">{r.name}</span>
            <span aria-hidden className="h-3 rounded-full bg-bg-2"><span className={cn("bar-in block h-full rounded-full", r.v < 0 ? "bg-danger" : r.bar)} style={{ width: `${Math.max(1.5, (Math.abs(r.v) / most) * 100)}%` }} /></span>
            <span className="text-right font-medium tabular-nums">{hidden ? pct(r.v) : signed(r.v)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-xs leading-relaxed t-muted">Gain on the same money put in on the same days, since {date(n.from)}. Leaves out dividends, charges and tax.{covers.of < covers.all && ` Covers the ${covers.of} of ${covers.all} companies whose trades are complete.`}</p>
    </div>
  );
}

function Notes({ list }: { list: ReturnType<typeof notesFor> }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="-mt-2 divide-y divide-hairline">
        {(all ? list : list.slice(0, 6)).map((n) => (
          <li key={n.id}>
            <Link prefetch={false} href={n.href} className="group flex items-center gap-3 py-3">
              {n.s ? <StockLogo symbol={n.s} size="sm" className="self-start" /> : <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center self-start rounded-md bg-bg-2"><span className="h-2 w-2 rounded-full bg-warning" /></span>}
              <span className="min-w-0 flex-1 text-sm leading-relaxed"><span className="block font-medium group-hover:underline">{n.title}</span><span className="block t-mid">{n.text}</span></span>
              <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
      {list.length > 6 && <button type="button" onClick={() => setAll((v) => !v)} className="btn-ghost mt-2 !min-h-11">{all ? "Show fewer" : `Show all ${list.length}`}</button>}
    </>
  );
}

function Files({ saved, w }: { saved: Saved; w: Worked }) {
  const [sure, setSure] = useState(false), why = new Map<string, number>();
  for (const l of saved.left) why.set(l.why, (why.get(l.why) ?? 0) + 1);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="What you have added" lead="Kept in this browser, on this device. Your files are never uploaded.">
        <ul className="divide-y divide-hairline text-sm">{saved.files.map((f, i) => <li key={i} className="flex items-baseline justify-between gap-3 py-2.5"><span className="min-w-0 truncate font-medium">{f.name}</span><span className="shrink-0 tabular-nums t-muted">{f.rows} {f.kind === "held" ? (f.rows === 1 ? "holding" : "holdings") : f.rows === 1 ? "trade" : "trades"}</span></li>)}</ul>
        {w.problems.length > 0 && <div className="mt-4 border-t border-hairline pt-4 text-sm"><h4 className="font-medium">Does not add up</h4><ul className="mt-2 space-y-2">{w.problems.slice(0, 8).map((p) => <li key={p.s} className="leading-relaxed"><span className="font-medium">{p.n}.</span> <span className="t-mid">{p.says}</span></li>)}</ul>{w.problems.length > 8 && <p className="mt-2 t-muted">And {w.problems.length - 8} more.</p>}</div>}
        {saved.left.length > 0 && (
          <details className="mt-4 border-t border-hairline pt-4 text-sm">
            <summary className="min-h-8 cursor-pointer font-medium">{saved.left.length} {saved.left.length === 1 ? "row was" : "rows were"} left out</summary>
            <ul className="mt-1 space-y-1 t-mid">{[...why].map(([reason, n]) => <li key={reason}>{n} {n === 1 ? "is" : "are"} {reason}: {saved.left.filter((l) => l.why === reason).slice(0, 4).map((l) => `${l.what} (line ${l.line})`).join(", ")}{n > 4 ? " and more" : ""}</li>)}</ul>
          </details>
        )}
        <div className="mt-4 border-t border-hairline pt-4">
          {sure ? <div className="flex flex-wrap items-center gap-2 text-sm"><span className="mr-1">Remove all of it from this device?</span><button type="button" onClick={() => keep(NOTHING)} className="btn-brand !min-h-11">Remove</button><button type="button" onClick={() => setSure(false)} className="btn-ghost !min-h-11">Keep it</button></div>
            : <button type="button" onClick={() => setSure(true)} className="btn-ghost !min-h-11">Remove everything</button>}
        </div>
      </Panel>
      <Panel title="Add another file" lead="Trades you have added before are not counted twice."><AddFile saved={saved} /></Panel>
    </div>
  );
}
