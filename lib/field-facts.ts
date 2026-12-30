// What is worth saying about a group of companies, from their own figures. The picture on the home page
// shows the group (lib/field.ts), and this finds the thing about it that a reader would not have guessed.
import { peersOf } from "./sky";

/** The figures of one company that a finding can rest on. */
export type Known = { /** Its sector. */ sec: string; /** The latest day's move, in percent. */ d: number | null; /** Percent below its one-year high. */ hi: number | null; r3m: number | null; pe: number | null; roe: number | null };
export type Past = { beat: number } | null | undefined;
/** `finding` stands beside the count in large type, `more` below it. `sector` is the one the finding names. */
export type Told = { finding: string; more: string; sector: string | null; /** How surprising it is, to choose which question comes first. */ pull: number };

const middle = (list: (number | null)[]): number | null => { const s = list.filter((v): v is number => v !== null && Number.isFinite(v)).sort((a, b) => a - b); return s.length < 5 ? null : s[s.length >> 1]; };
/** A fall this far below the one-year high is worth counting, in percent. */
const FAR = 20;

/**
 * `fallen` is for a question that already asks for fallen prices, where a fall is no news. `past` is how often
 * stocks that passed the same rule went on to beat the Nifty, and `any` how often any stock did.
 */
export function tellingOf(hits: Known[], all: Known[], { fallen = false, past, any }: { fallen?: boolean; past?: Past; any?: Past } = {}): Told {
  const n = hits.length, short: { text: string; pull: number; sector?: string }[] = [], long: string[] = [];
  const count = (of: (k: Known) => boolean) => hits.filter(of).length, add = (text: string, pull: number, sector?: string) => short.push({ text, pull, sector });
  if (!n) return { finding: "", more: "", sector: null, pull: 0 };

  // One line of business that turns up far more often than it does in the whole market.
  const by = new Map<string, number>();
  hits.forEach((k) => by.set(k.sec, (by.get(k.sec) ?? 0) + 1));
  const [sec, most] = [...by].filter(([s]) => peersOf(s)).sort((a, b) => b[1] - a[1])[0] ?? ["", 0], share = most / n, usual = all.filter((k) => k.sec === sec).length / all.length;
  if (n >= 15 && most >= 6 && share >= 0.2 && share >= usual * 2) add(`${most} are ${peersOf(sec)}.`, 50 + share * 100 + Math.min(5, share / usual) * 5, sec);

  // Far below the high, or, where that is the question itself, how far.
  const far = count((k) => (k.hi ?? 0) >= FAR), depth = middle(hits.map((k) => k.hi));
  if (fallen && depth !== null && depth >= FAR) add(`Half are down ${Math.floor(depth)}% or more from their one-year high.`, 90);
  else if (!fallen && n >= 8 && far / n >= 0.4) add(`${far} are ${FAR}% or more below their one-year high.`, 60 + (far / n) * 50);

  const slid = count((k) => (k.r3m ?? 0) < 0), rose = count((k) => (k.d ?? 0) > 0);
  if (!fallen && n >= 8 && slid / n >= 0.65) add(`Yet ${slid} fell over the past three months.`, 55 + (slid / n) * 40);
  // A company without a price today has not failed to rise.
  const told = count((k) => k.d !== null) >= n * 0.8;
  if (told && n >= 10 && rose / n <= 0.35) add(rose ? `Only ${rose} rose in the latest session.` : "Not one rose in the latest session.", 65 + (0.35 - rose / n) * 60);
  if (told && n >= 10 && rose / n >= 0.7) add(`${rose} rose in the latest session.`, 65 + (rose / n - 0.7) * 60);

  // How such stocks did afterwards comes before anything else that can be said below. A gap under five points is no difference.
  if (past && any) long.push(Math.abs(past.beat - any.beat) < 5 ? `In the past year such stocks did no better than others: ${past.beat}% beat the Nifty in the month after, against ${any.beat}% of all stocks.` : `In the past year ${past.beat}% of such stocks beat the Nifty in the month after, against ${any.beat}% of all stocks.`);
  const pe = middle(hits.map((k) => k.pe)), allPe = middle(all.map((k) => k.pe)), roe = middle(hits.map((k) => k.roe)), allRoe = middle(all.map((k) => k.roe));
  if (pe && allPe && (pe / allPe >= 1.5 || pe / allPe <= 0.78)) long.push(`The typical one costs ${Math.round(pe)} times its yearly profit, against ${Math.round(allPe)} for all companies.`);
  if (roe && allRoe && allRoe > 0 && roe / allRoe >= 1.5) long.push(`The typical one earns ₹${Math.round(roe)} a year on every ₹100 its owners have put in, against ₹${Math.round(allRoe)} for all companies.`);

  short.sort((a, b) => b.pull - a.pull);
  const [first, second] = short;
  return { finding: first?.text ?? "", more: long[0] ?? second?.text.replace(/^(Yet )?(\d+) /, "$2 of them ") ?? "", sector: first?.sector ?? null, pull: first?.pull ?? 0 };
}

/** The whole market in the same two parts: how many went the way most did, and how many are far below their high. */
export function everyoneOf(all: Known[]): { n: number; says: string; finding: string } {
  const rose = all.filter((k) => (k.d ?? 0) > 0).length, fell = all.filter((k) => (k.d ?? 0) < 0).length, far = all.filter((k) => (k.hi ?? 0) >= FAR).length;
  if (all.filter((k) => k.d !== null).length < all.length * 0.8) return { n: all.length, says: "companies, one dot each", finding: "The larger the dot, the more the company is worth." };
  return { n: Math.max(rose, fell), says: `of ${all.length} companies ${fell > rose ? "fell" : "rose"} in the latest session`, finding: far ? `${far} are now ${FAR}% or more below their one-year high.` : "" };
}
