import { Check, CircleAlert, Minus } from "lucide-react";
import { atAGlance, type Visual } from "@/lib/at-a-glance";
import { DotStrip, Meter, MiniBars, Spark, StepScale } from "@/components/ui/MiniCharts";
import { getStatements } from "@/lib/statements";
import { formatMoney } from "@/lib/utils";
import { isLender } from "@/lib/company-metrics";
import { changesOf, getConcalls } from "@/lib/concalls";
import { getFundamentals } from "@/lib/fundamentals";
import type { SymbolEntry } from "@/lib/nse-symbols";
import { peerGroup } from "@/lib/peer-group";
import { getTechnicals } from "@/lib/technical-universe";
import { getUniverse } from "@/lib/universe";

/** Six plain answers at the top of a stock page, each opening the section with the working. */
export async function AtAGlance({ entry }: { entry: SymbolEntry }) {
  const [f, universe, snap, calls, statements] = await Promise.all([
    getFundamentals(entry.symbol, entry.exchange).catch(() => null),
    getUniverse(),
    getTechnicals(),
    getConcalls(),
    getStatements().catch(() => null),
  ]);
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
      <ul className="mt-3 grid gap-x-10 border-t border-border md:grid-cols-2 xl:grid-cols-3">
        {answers.map((a) => (
          <li key={a.question} className="border-b border-hairline">
            <a href={a.href} className="group grid grid-cols-[20px_1fr] gap-x-2 py-3 hover:bg-bg-2">
              <span className="pt-0.5">
                {a.good === true ? <Check className="h-4 w-4 text-accent" aria-label="Good sign" /> : a.good === false ? <CircleAlert className="h-4 w-4 text-warning" aria-label="Worth a closer look" /> : <Minus className="h-4 w-4 text-muted" aria-label="Neither good nor bad" />}
              </span>
              <div>
                <div className="text-sm font-medium group-hover:underline">{a.question}</div>
                <p className="mt-0.5 text-sm t-mid">{a.answer}</p>
                {a.visual && <div className="mt-2.5"><Chart v={a.visual} /></div>}
              </div>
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
      return <DotStrip values={v.values} mine={v.mine} format={(x) => `P/E ${times(x)}`} caption={`P/E ${times(Math.min(...v.values, v.mine))} to ${times(Math.max(...v.values, v.mine))}`} />;
    case "spark":
      return <Spark values={v.values} />;
    case "meter":
      return <Meter value={v.value} max={v.max} ticks={v.ticks} format={v.unit === "percent" ? (x) => `${Math.round(x)}%` : (x) => `${per100(x)} per ₹100`} caption={v.unit === "percent" ? "Weak, fair, strong" : "Low, moderate, high"} />;
    case "scale":
      return <StepScale steps={v.steps} current={v.current} />;
  }
}
