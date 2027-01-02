import Link from "next/link";
import { ipoHref } from "@/lib/ipo-page";
import { gain, listsOn, stageOf, timesText, today, type Stage } from "@/lib/ipo-view";
import type { Issue } from "@/lib/ipos";
import { cn } from "@/lib/utils";

const short = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const rupees = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const crore = (v: number) => `₹${(v >= 100 ? Math.round(v) : v).toLocaleString("en-IN")} crore`;
export const priceOf = (i: Issue) => (i.at ? `₹${i.at}` : i.lo === i.hi ? `₹${i.hi}` : `₹${i.lo} to ₹${i.hi}`);
const LABEL: Record<Stage, string> = { open: "Open now", closed: "Waiting to list", soon: "Coming up", listed: "Just listed" };

/** Opens, closes, first day of trading, with the dot where things stand. It breathes while bids are being taken. */
export function Steps({ issue, stage, now }: { issue: Issue; stage: Stage; now: number }) {
  const expected = listsOn(issue), late = stage === "closed" && expected < today(now), steps: [string, string][] = [["Opens", short(issue.open)], ["Closes", short(issue.close)], [stage === "listed" ? "Listed" : "Lists around", issue.on ? short(issue.on) : late ? "Any day now" : short(expected)]];
  const at = stage === "soon" ? -1 : stage === "open" ? 0 : stage === "closed" ? 1 : 2;
  return (
    <ol className="mt-4 flex">
      {steps.map(([label, when], i) => (
        <li key={label} className="relative flex-1 text-xs">
          {i < 2 && <span aria-hidden className="absolute left-0 right-0 top-[5px] h-0.5 bg-bg-2">{i < at && <span className="bar-in block h-full bg-mark" style={{ ["--i" as string]: i * 4 }} />}{i === at && stage !== "listed" && <span className="bar-in block h-full w-1/2 bg-mark" style={{ ["--i" as string]: i * 4 }} />}</span>}
          <span aria-hidden className={cn("relative block h-3 w-3 rounded-full border-2", i <= at ? "border-mark bg-mark" : "border-border-strong bg-card")} />
          <span className="mt-1.5 block t-muted">{i === 0 && at >= 0 ? "Opened" : i === 1 && at >= 1 ? "Closed" : label}</span><span className="block font-medium">{when}</span>
        </li>
      ))}
    </ol>
  );
}

/** Who wanted it: three groups on one scale, by ratio, since one can ask for a hundred times what another does. */
export function Wanted({ asked }: { asked: NonNullable<Issue["asked"]> }) {
  const groups = ([["Big funds", asked.big], ["Bids above ₹2 lakh", asked.rich], ["Small investors", asked.small]] as [string, number | undefined][]).filter((g): g is [string, number] => g[1] !== undefined), wide = (v: number) => Math.max(3, Math.min(100, (Math.log10(1 + v) / Math.log10(301)) * 100));
  return (
    <div className="mt-4">
      <p className="text-sm"><span className="t-mid">Asked for</span> <span className="font-semibold tabular-nums">{timesText(asked.all)} times</span> <span className="t-mid">over</span></p>
      <ul className="mt-2 space-y-1.5 text-xs">
        {groups.map(([label, v], i) => (
          <li key={label} className="grid grid-cols-[minmax(0,1.35fr)_minmax(2rem,1fr)_2.75rem] items-center gap-2">
            <span className="t-mid">{label}</span><span aria-hidden className="h-2 rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${wide(v)}%`, ["--i" as string]: i * 2 }} /></span><span className="text-right font-medium tabular-nums">{timesText(v)}×</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Where each hundred rupees goes: into the company, or to those selling their own shares. */
export function Money({ fresh = 0, sale = 0 }: { fresh?: number; sale?: number }) {
  const all = fresh + sale, share = Math.round((fresh / all) * 100);
  return (
    <div className="mt-4 text-sm">
      <p className="t-mid">{!sale ? <>All <span className="font-medium text-fg">{crore(fresh)}</span> goes to the company.</> : !fresh ? <>All <span className="font-medium text-fg">{crore(sale)}</span> goes to earlier owners who are selling. The company gets nothing.</> : <>Of every ₹100, <span className="font-medium text-fg">₹{share}</span> goes to the company and <span className="font-medium text-fg">₹{100 - share}</span> to earlier owners who are selling.</>}</p>
      <span aria-hidden className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full">{fresh > 0 && <span className="bg-d1" style={{ flexGrow: fresh }} />}{sale > 0 && <span className="bg-border-strong" style={{ flexGrow: sale }} />}</span>
    </div>
  );
}

/** The issues of the moment, one card each. */
export function NowCards({ issues, now }: { issues: Issue[]; now: number }) {
  return (
    <ul className="swipe grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {issues.map((i) => {
        const stage = stageOf(i, now), paid = i.at ?? i.hi, one = i.first && i.at ? (i.first[1] / i.at - 1) * 100 : null;
        return (
          <li key={`${i.s}${i.open}`} className="card relative flex min-w-0 flex-col p-4">
            <div className="flex items-center justify-between gap-2">
              <span className={cn("chip shrink-0", stage === "open" && "chip-accent")}>{stage === "open" && <span aria-hidden className="beat mr-1.5" />}{LABEL[stage]}</span>
              {i.b === "sme" && <span className="text-xs t-muted">Small company</span>}
            </div>
            <h3 className="mt-2.5 truncate text-lg font-semibold leading-snug" title={i.n}><Link href={ipoHref(i)} className="after:absolute after:inset-0 hover:underline">{i.n}</Link></h3>
            <p className="text-sm tabular-nums t-mid">{priceOf(i)} a share</p>
            <Steps issue={i} stage={stage} now={now} />
            {one !== null ? <p className="mt-4 text-sm">Ended its first day <span className={cn("font-semibold tabular-nums", one > 0 ? "text-accent" : "text-danger")}>{gain(one)}</span> against the price paid.</p>
              : i.lot ? <p className="mt-4 text-sm"><span className="text-lg font-semibold tabular-nums">{rupees(i.lot * paid)}</span> <span className="t-mid">for {i.b === "sme" ? "two lots" : "one lot"}, {i.lot.toLocaleString("en-IN")} shares</span></p> : null}
            {i.asked ? <Wanted asked={i.asked} /> : i.people ? <p className="mt-4 text-sm"><span className="font-semibold tabular-nums">{i.people.toLocaleString("en-IN")}</span> <span className="t-mid">applications</span></p> : stage === "soon" ? <p className="mt-4 text-sm t-muted">Bids start at 10 in the morning.</p> : null}
            {(i.fresh || i.sale) && <Money fresh={i.fresh} sale={i.sale} />}
          </li>
        );
      })}
    </ul>
  );
}
