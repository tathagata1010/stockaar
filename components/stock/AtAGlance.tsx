import { Check, CircleAlert, Minus } from "lucide-react";
import { atAGlance, type Visual } from "@/lib/at-a-glance";
import { middleOf, PairBars } from "@/components/charts/Compare";
import { Meter, MiniBars, Spark, StepScale } from "@/components/ui/MiniCharts";
import { getStatements } from "@/lib/statements";
import { formatMoney } from "@/lib/utils";
import { isLender } from "@/lib/company-metrics";
import { changesOf, getConcalls } from "@/lib/concalls";
import { getDocNotes } from "@/lib/doc-notes";
import type { DocNote } from "@/lib/guidance/document";
import { getFundamentals } from "@/lib/fundamentals";
import { callHeldOn, getDocuments } from "@/lib/guidance";
import type { SymbolEntry } from "@/lib/nse-symbols";
import { peerGroup } from "@/lib/peer-group";
import { getTechnicals } from "@/lib/technical-universe";
import { getUniverse } from "@/lib/universe";
import { demergedOn } from "@/lib/year-range";

/** Six plain answers at the top of a stock page, each opening the section with the working. */
export async function AtAGlance({ entry }: { entry: SymbolEntry }) {
  const [f, universe, snap, calls, statements, documents, demerged, notes] = await Promise.all([
    getFundamentals(entry.symbol, entry.exchange).catch(() => null),
    getUniverse(),
    getTechnicals(),
    getConcalls(),
    getStatements().catch(() => null),
    getDocuments(entry.symbol).catch(() => []),
    demergedOn(entry.symbol),
    getDocNotes().catch(() => ({}) as Record<string, DocNote>),
  ]);
  // The newest filing we have read, preferring one about results or plans.
  const read = documents.filter((d) => notes[d.url]).sort((a, b) => b.at.localeCompare(a.at));
  const told = read.find((d) => /guidance|expects?|target|results/i.test(notes[d.url].gist)) ?? read[0];
  const row = universe.find((r) => r.entry.symbol === entry.symbol);
  const group = peerGroup(entry.symbol, 4);
  const members = new Set(group?.members ?? []);
  const peerPe = universe
    .filter((r) => r.entry.symbol !== entry.symbol && members.has(r.entry.symbol))
    .map((r) => r.fundamentals?.trailingPE)
    .filter((p): p is number => typeof p === "number" && p > 0 && p < 500);
  const call = calls[entry.symbol];
  const answers = atAGlance({
    f: f ?? row?.fundamentals ?? null,
    m: row?.metrics,
    t: snap?.rows[entry.symbol],
    niftyR3m: snap?.nifty.r3m ?? null,
    outlook: row?.outlook,
    call,
    changes: call?.previousAt ? changesOf(call) : undefined,
    callHeld: call ? null : callHeldOn(documents),
    told: told ? { kind: notes[told.url].kind, at: told.at, gist: notes[told.url].gist } : null,
    lender: isLender(entry.sector),
    peers: group && group.level !== "sector" ? { pe: peerPe, group: group.name } : null,
    years: statements?.[entry.symbol],
  });
  const fine = answers.filter((a) => a.good === true).length;
  const look = answers.filter((a) => a.good === false).length;

  return (
    <div>
      <p className="text-sm t-muted">
        {fine} of {answers.length} look fine{look ? `, ${look} worth a closer look` : ""}. Each answer comes from the figures further down; open one to see the working. Not advice.
      </p>
      {demerged && (
        <p className="mt-2 max-w-3xl text-sm">
          {entry.name} split off part of its business on {new Date(demerged).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}, and shareholders received shares in the new company. Growth in sales and profit compares today&rsquo;s smaller company with the larger one before it.
        </p>
      )}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {answers.map((a) => (
          <li key={a.question}>
            <a href={a.href} className="card flex h-full flex-col p-4">
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold">{a.question}</span>
                {a.good === true ? <Check className="h-5 w-5 shrink-0 rounded-full bg-accent/10 p-[3px] text-accent" aria-label="Good sign" /> : a.good === false ? <CircleAlert className="h-5 w-5 shrink-0 rounded-full bg-warning/10 p-[3px] text-warning" aria-label="Worth a closer look" /> : <Minus className="h-5 w-5 shrink-0 rounded-full bg-bg-2 p-[3px] text-muted" aria-label="Neither good nor bad" />}
              </span>
              <span className="mt-1.5 text-sm leading-snug t-mid">{a.answer}</span>
              {a.visual && <span className="mt-auto block overflow-hidden pt-3"><Chart v={a.visual} /></span>}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

const per100 = (v: number) => `₹${Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-IN")}`;
const times = (v: number) => (v < 10 ? v.toFixed(1) : Math.round(v).toString());

function Chart({ v }: { v: Visual }) {
  switch (v.kind) {
    case "bars":
      return <MiniBars values={v.values} labels={v.labels} format={v.unit === "crore" ? (x) => formatMoney(x * 1e7) : (x) => `${per100(x)} per ₹100 of sales`} />;
    case "strip":
      return <PairBars mine={v.mine} typical={middleOf(v.values)} format={times} compact />;
    case "spark":
      return <Spark values={v.values} />;
    case "meter":
      return <Meter value={v.value} max={v.max} ticks={v.ticks} format={v.unit === "percent" ? (x) => `${Math.round(x)}%` : (x) => `${per100(x)} per ₹100`} caption={v.unit === "percent" ? "Weak, fair, strong" : "Low, moderate, high"} />;
    case "scale":
      return <StepScale steps={v.steps} current={v.current} />;
  }
}
