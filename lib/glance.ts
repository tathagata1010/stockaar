// The six answers about a company, with everything they are worked out from. The stock page
// and the company's story (lib/story-data.ts) both read them here, so they always agree.
import { cache } from "react";
import { atAGlance, type Answer } from "./at-a-glance";
import { isLender } from "./company-metrics";
import { changesOf, getConcalls } from "./concalls";
import { getDocNotes } from "./doc-notes";
import { getFundamentals } from "./fundamentals";
import { callHeldOn, getDocuments } from "./guidance";
import type { DocNote } from "./guidance/document";
import type { SymbolEntry } from "./nse-symbols";
import { peerGroup } from "./peer-group";
import { getStatements } from "./statements";
import { getTechnicals } from "./technical-universe";
import { getUniverse } from "./universe";
import { demergedOn } from "./year-range";

export const glanceOf = cache(async (entry: SymbolEntry): Promise<{ answers: Answer[]; demerged: string | null }> => {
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
  return { answers, demerged };
});
