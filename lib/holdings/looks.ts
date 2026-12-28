// What is worth a look in somebody's holdings. Each line states a fact from the shared file or
// from their own trades, and says where to read more. Never what to do about it.
import { niftyWeightFor } from "@/lib/doctor/nifty-sector-weights";
import { brief } from "./pictures";
import type { Book } from "./types";
import { daysBetween, type Worked } from "./work";

export type Note = { id: string; s?: string; title: string; text: string; href: string };

/** The caution lists (lib/scans.ts) worth a line beside a holding, said of one company. High P/E and a falling price are left out: the reader can see both. */
export const SAYS: Record<string, string> = {
  "loss-making": "It lost money over the past twelve months.",
  "profit-sliding": "Profit has fallen three quarters in a row.",
  "shrinking-business": "Sales and profit are both falling.",
  "heavy-debt": "It owes much more than its shareholders have put in.",
  "thin-interest-cover": "Its operating profit barely covers the interest it owes.",
  "targets-cut": "Management expects less than it did a quarter ago.",
  "accounts-to-question": "Several things in its yearly accounts deserve a second look.",
  "profit-without-cash": "It reports a profit but has collected little of it in cash.",
  "promoters-selling": "Its promoters sold part of their holding in the past six months.",
  "more-shares": "It has over 15% more shares than three years ago, so each one owns a smaller slice.",
  "management-careful": "On its latest call, management warned as often as it promised.",
  "sold-in-earnest": "It fell sharply on heavy selling in the latest session.",
};

const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const stock = (s: string, hash = "") => `/stock/${encodeURIComponent(s)}${hash}`;

export function notesFor(w: Worked, book: Book): Note[] {
  const out: Note[] = [];
  for (const h of w.holdings) { const f = book.stocks[h.s]?.f; if (f) out.push({ id: `f${h.s}`, s: h.s, title: brief(h.n), text: `${f.join(". ")}.`, href: "/warnings" }); }
  const top = w.holdings[0], sector = w.sectors[0];
  if (top && top.share > 25 && w.holdings.length > 1) out.push({ id: "one", s: top.s, title: `${Math.round(top.share)}% in one company`, text: `If ${brief(top.n)} fell by half, everything you hold would lose ${Math.round(top.share / 2)}%.`, href: stock(top.s) });
  if (sector && sector.share > 40 && w.sectors.length > 1) { const usual = niftyWeightFor(sector.c); out.push({ id: "sector", title: `${Math.round(sector.share)}% in ${sector.c}`, text: `Companies in one line of work tend to fall together.${usual ? ` In the Nifty 50 it is about ${Math.round(usual)}%.` : ""}`, href: `/sectors/${encodeURIComponent(sector.c)}` }); }
  for (const h of w.holdings) {
    // Most serious first, which is the order they are written in above.
    const on = Object.keys(SAYS).filter((id) => book.stocks[h.s]?.w?.includes(id));
    if (on.length) out.push({ id: `w${h.s}`, s: h.s, title: brief(h.n), text: `${on.slice(0, 2).map((id) => SAYS[id]).join(" ")}${on.length > 2 ? ` And ${on.length - 2} more on its page.` : ""}`, href: stock(h.s, "#checks") });
  }
  for (const h of w.holdings) if (h.split) out.push({ id: `x${h.s}`, s: h.s, title: `${brief(h.n)} split in two`, text: `A business was split off on ${day(h.split)}. Part of what you paid now sits in that company's shares, so the result here looks worse than it is.`, href: stock(h.s) });
  // A gain on shares held over a year is taxed at a lower rate, so the day is worth knowing.
  for (const h of w.holdings) if (h.soon && h.soon.gain > 0 && daysBetween(w.day, h.soon.day) <= 45) out.push({ id: `y${h.s}`, s: h.s, title: `${brief(h.n)} turns one on ${day(h.soon.day).replace(/ \d{4}$/, "")}`, text: "From then a gain on those shares counts as long term, which is taxed at a lower rate.", href: "/tools/capital-gains-tax-calculator" });
  return out;
}
