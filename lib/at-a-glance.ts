// The six questions most people ask first about a company, each answered in a sentence
// from figures already on the page, with a mark and a link to where the working is.
// Fixed rules, no model: the same figures always give the same answers.
import type { CompanyMetrics } from "./company-metrics";
import type { YearFigures } from "./statements";
import type { Fundamentals } from "./fundamentals";
import type { Concall } from "./guidance/concall";
import type { Outlook } from "./outlook-view";
import type { StockTechnical } from "./technical-universe";

/** A small chart under an answer, showing the same figures. */
export type Visual =
  | { kind: "bars"; values: number[]; labels: string[]; unit: "crore" | "per100" }
  | { kind: "strip"; values: number[]; mine: number }
  | { kind: "spark"; values: number[] }
  | { kind: "meter"; value: number; max: number; ticks: number[]; unit: "per100" | "percent" }
  | { kind: "scale"; steps: string[]; current: number };

export type Answer = {
  question: string;
  answer: string;
  visual?: Visual;
  /** true: a good sign; false: worth a closer look; undefined: neither, or not known. */
  good?: boolean;
  /** The section on the page with the working. */
  href: string;
};

export type GlanceInput = {
  f: Fundamentals | null;
  m: CompanyMetrics | null | undefined;
  t: StockTechnical | null | undefined;
  niftyR3m: number | null;
  outlook: Outlook | null | undefined;
  call: Concall | null | undefined;
  changes?: { raised: number; cut: number };
  /** The newest call filing when there is no summary, such as a recording. */
  callHeld?: { at: string; transcript: boolean } | null;
  /** What another filing to investors said, for companies with no call. */
  told?: { kind: string; at: string; gist: string } | null;
  lender: boolean;
  /** P/E of each same-industry peer with one, and the name of the group. */
  peers: { pe: number[]; group: string } | null;
  /** Yearly statements, oldest first, for the small charts. */
  years?: YearFigures[];
};

const fyLabel = (y: string) => (y.endsWith("-03") ? `FY${y.slice(2, 4)}` : y.slice(0, 4));
const TONES = ["careful", "mixed", "positive", "upbeat"] as const;

const pct = (v: number) => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}%`;
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${pct(v)}`;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Growth from a tiny base ("206% a year") says more about the base than the business. */
const SANE = 100;
const grew = (v: number, what: string) => (v > SANE ? `${what} more than doubled each year, from a small base` : `${what} ${v >= 0 ? "grew" : "shrank"} ${pct(v)} a year`);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

/** Every question below, in the order they are asked. The voice reads them out (lib/spoken.ts). */
export const QUESTIONS = ["Is the business growing?", "Does it make good money?", "Is the profit real?", "Is the price high?", "What did management say last?", "How is the share price doing?", "Does it owe too much?"] as const;

export function atAGlance(i: GlanceInput): Answer[] {
  const { f, m, t, lender } = i;
  const out: Answer[] = [];
  const years = (i.years ?? []).filter((y) => num(y.sales) && y.sales! > 0).slice(-5);
  const labels = years.map((y) => fyLabel(y.y));

  // 1. Growing?
  {
    const parts: string[] = [];
    if (num(m?.sales3)) parts.push(`Over three years, ${grew(m.sales3, lender ? "income" : "sales")}${num(m?.profit3) ? ` and ${grew(m.profit3, "profit")}` : ""}.`);
    if (num(f?.earningsGrowth)) parts.push(`Last quarter's profit: ${signed(f.earningsGrowth * 100)} on a year earlier.`);
    out.push({
      question: "Is the business growing?",
      answer: parts.join(" ") || "Not enough reported results to say.",
      good: num(m?.profit3) ? (m.profit3 > 10 && (m.sales3 ?? 0) > 5 ? true : m.profit3 < 0 ? false : undefined) : undefined,
      href: "#financials",
      visual: years.length >= 2 ? { kind: "bars", values: years.map((y) => y.sales!), labels, unit: "crore" } : undefined,
    });
  }

  // 2. Does it make real money?
  if (lender) {
    const roe = num(f?.returnOnEquity) ? f.returnOnEquity * 100 : null;
    out.push({
      question: "Does it make good money?",
      answer: roe === null ? "Not reported." : `Earns ₹${Math.round(roe)} a year on every ₹100 of shareholders' money.`,
      good: roe === null ? undefined : roe >= 15 ? true : roe < 8 ? false : undefined,
      href: "#financials",
      visual: roe === null ? undefined : { kind: "meter", value: roe, max: 30, ticks: [8, 15], unit: "percent" },
    });
  } else {
    const margin = num(f?.profitMargin) ? f.profitMargin * 100 : null;
    const parts: string[] = [];
    if (margin !== null) parts.push(margin >= 0 ? `Keeps ₹${margin < 10 ? margin.toFixed(1) : Math.round(margin)} of every ₹100 of sales as profit.` : "Is losing money.");
    // Cash against profit means nothing once there is no profit.
    if (num(m?.cash) && (margin === null || margin >= 0)) parts.push(m.cash >= 80 ? "The profit arrives as cash." : m.cash >= 0 ? `Only ₹${Math.round(m.cash)} of each ₹100 of profit arrived as cash over three years.` : "The business used up cash over three years.");
    out.push({
      question: "Is the profit real?",
      answer: parts.join(" ") || "Not enough reported results to say.",
      good: margin === null ? undefined : margin < 0 ? false : num(m?.cash) ? (m.cash >= 80 ? true : m.cash < 50 ? false : undefined) : undefined,
      href: "#financials",
      visual: years.filter((y) => num(y.profit)).length >= 2
        ? { kind: "bars", values: years.filter((y) => num(y.profit)).map((y) => (y.profit! / y.sales!) * 100), labels: years.filter((y) => num(y.profit)).map((y) => fyLabel(y.y)), unit: "per100" }
        : undefined,
    });
  }

  // 3. Is the price high? Against its own growth first, then against its peers.
  {
    const pe = num(f?.trailingPE) && f.trailingPE > 0 ? f.trailingPE : null;
    const parts: string[] = [];
    let good: boolean | undefined;
    if (pe !== null && i.peers && i.peers.pe.length >= 3) {
      const typical = median(i.peers.pe);
      const cheaper = i.peers.pe.filter((p) => p > pe).length;
      parts.push(`P/E ${pe.toFixed(pe < 10 ? 1 : 0)} against ${typical.toFixed(typical < 10 ? 1 : 0)} for a typical company in ${i.peers.group}: cheaper than ${cheaper} of ${i.peers.pe.length}.`);
    } else if (pe !== null) parts.push(`You pay ₹${pe.toFixed(pe < 10 ? 1 : 0)} for every ₹1 of yearly profit.`);
    else parts.push(num(f?.trailingPE) || f?.netIncomeTTM !== undefined ? "No P/E: the company made a loss over the past year." : "No P/E available.");
    if (num(m?.implied) && num(m?.profit3) && m.profit3 <= SANE) {
      parts.push(`The price assumes profit grows ${pct(m.implied)} a year; it grew ${pct(m.profit3)} over three years.`);
      good = m.implied <= m.profit3 ? true : m.implied > Math.max(m.profit3 * 1.5, m.profit3 + 8) ? false : undefined;
    }
    // Past growth cannot excuse any price: nothing keeps growing fast enough for a P/E this far above its peers.
    const usual = i.peers && i.peers.pe.length >= 3 ? median(i.peers.pe) : null;
    if (pe !== null && (pe > 100 || (usual !== null && pe > 40 && pe > usual * 3))) good = false;
    else if (good && pe !== null && usual !== null && pe > usual * 1.5) good = undefined;
    out.push({
      question: "Is the price high?",
      answer: parts.join(" "),
      good,
      href: "#priced-in",
      visual: pe !== null && i.peers && i.peers.pe.length >= 3 ? { kind: "strip", values: i.peers.pe, mine: pe } : undefined,
    });
  }

  // 4. What did management say last?
  {
    const { call, outlook, changes } = i;
    let answer = i.callHeld
      ? `Held an earnings call around ${new Date(i.callHeld.at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}. ${i.callHeld.transcript ? "The transcript is out, but we have not summarised it yet." : "We have the recording but not the transcript yet, so there is no summary."}`
      : i.told ? `No earnings call found. Its ${i.told.kind.toLowerCase()} of ${new Date(i.told.at).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })} said: ${i.told.gist}`
      : "No earnings call filing found in the past few months.";
    let good: boolean | undefined;
    if (call || outlook) {
      const tone = outlook?.view ? `${outlook.view[0].toUpperCase()}${outlook.view.slice(1)} on the outlook.` : "";
      const moved = changes && (changes.raised || changes.cut) ? ` Raised ${changes.raised || "no"} target${changes.raised === 1 ? "" : "s"}, cut ${changes.cut || "none"}.` : "";
      const dodged = call?.dodged.length ? ` Left ${call.dodged.length} question${call.dodged.length === 1 ? "" : "s"} unanswered.` : "";
      answer = `${tone}${moved}${dodged}`.trim() || call?.headline[0]?.text || "Said little with figures.";
      good = outlook?.view === "careful" || (changes && changes.cut > changes.raised) ? false : outlook?.view === "upbeat" || outlook?.view === "positive" ? true : undefined;
    }
    const tone = outlook?.view ? TONES.indexOf(outlook.view as (typeof TONES)[number]) : -1;
    out.push({
      question: "What did management say last?",
      answer,
      good,
      href: "#outlook",
      visual: tone >= 0 ? { kind: "scale", steps: ["Careful", "Mixed", "Positive", "Upbeat"], current: tone } : undefined,
    });
  }

  // 5. How is the share price doing?
  if (t) {
    const parts: string[] = [];
    if (num(t.strength)) parts.push(`Has outrun ${t.strength}% of stocks lately.`);
    if (num(t.r3m)) parts.push(`Three months: ${signed(t.r3m)}${num(i.niftyR3m) ? ` (Nifty ${signed(i.niftyR3m)})` : ""}.`);
    out.push({
      question: "How is the share price doing?",
      answer: parts.join(" ") || "Too new to rate.",
      good: num(t.strength) ? (t.strength >= 60 && t.stage === "rising" ? true : t.strength < 30 || t.stage === "falling" ? false : undefined) : undefined,
      href: "#price",
      visual: t.spark?.length >= 3 ? { kind: "spark", values: t.spark } : undefined,
    });
  }

  // 6. Does it owe too much?
  if (!lender) {
    const de = num(f?.debtToEquity) ? f.debtToEquity : null;
    const cover = num(m?.icov) ? m.icov : null;
    let answer = de === null ? "Debt not reported." : de < 1 ? "Owes almost nothing." : `Owes ₹${Math.round(de).toLocaleString("en-IN")} for every ₹100 of shareholders' money.`;
    if (cover !== null && de !== null && de >= 1) answer += cover > 999 ? "" : cover <= 0 ? " There is no operating profit to pay the interest from." : ` Operating profit covers interest ${cover.toFixed(cover < 10 ? 1 : 0)} times.`;
    out.push({
      question: "Does it owe too much?",
      answer,
      good: de === null ? undefined : de < 50 && (cover === null || cover >= 3) ? true : de > 150 || (cover !== null && cover < 2) ? false : undefined,
      href: "#financials",
      // Marks at 50 and 150, where the answer turns from low to moderate to high.
      visual: de === null ? undefined : { kind: "meter", value: de, max: 200, ticks: [50, 150], unit: "per100" },
    });
  }
  return out;
}
