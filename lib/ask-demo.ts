// Three questions an assistant might put to us, answered with today's figures.
import type { Exchange } from "../components/AskDemo";
import type { ScanData } from "./scan-data";
import { SCANS } from "./scans";
import { verdict } from "./track-record";

const list = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");

export function demoOf({ results, snap }: Pick<ScanData, "results" | "snap">): Exchange[] {
  const out: Exchange[] = [], row = results.rows.ITC, passed = SCANS.filter((s) => (results.bySymbol.ITC ?? []).includes(s.id)), good = passed.filter((s) => s.group !== "Caution"), bad = passed.filter((s) => s.group === "Caution");
  if (row) out.push({ id: "one", label: "One company", ask: "Which scans does ITC pass, and what are the rules?", lines: good.length ? [`${row.n} passes ${good.length} ${good.length === 1 ? "scan" : "scans"}: ${list(good.slice(0, 4).map((s) => s.name))}${good.length > 4 ? " among them" : ""}.`, `The rule of the first: ${good[0].rule}`, ...(bad.length ? [`It also raises ${bad.length === 1 ? "a caution" : `${bad.length} cautions`}: ${list(bad.slice(0, 2).map((s) => s.name))}.`] : [])] : [`${row.n} passes no scan today.`, ...(bad.length ? [`It raises ${bad.length === 1 ? "a caution" : `${bad.length} cautions`}: ${list(bad.slice(0, 2).map((s) => s.name))}.`] : [])] });
  const it = Object.values(results.rows).filter((r) => r.sec === "IT" && (r.roe ?? 0) > 20 && r.deb !== null && r.deb < 30).sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0));
  if (it.length > 2) out.push({ id: "find", label: "Find some", ask: "Find IT companies with return on equity above 20% and little debt.", lines: [`${it.length} match, with debt under 30% of their own money.`, `The three largest are ${list(it.slice(0, 3).map((r) => `${r.n} (${Math.round(r.roe!)}%)`))}.`] });
  const id = "six-month-breakouts", scan = SCANS.find((s) => s.id === id), now = results.byScan[id] ?? [], rec = snap.record.scans[id], any = snap.record.any;
  if (scan && now.length > 2 && rec && any) out.push({ id: "past", label: "Did it work?", ask: `Run the ${scan.name.toLowerCase()} scan. Did stocks on it do better than any other stock?`, lines: [`${now.length} stocks are on it now, ${list(now.slice(0, 3).map((s) => results.rows[s]?.n ?? s))} among them.`, verdict(rec, any), "That is the past year, a month after each stock joined."] });
  return out;
}
