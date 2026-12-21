import { runScans, type ScanResults } from "./scans";
import { getTechnicals, type TechnicalSnapshot } from "./technical-universe";
import { getUniverse, type UniverseRow } from "./universe";

type ScanData = { snap: TechnicalSnapshot; universe: UniverseRow[]; results: ScanResults };
let last: ScanData | null = null;

/** Null while either half of the market snapshot is still being built. */
export async function getScanData(): Promise<ScanData | null> {
  const [universe, snap] = await Promise.all([getUniverse(), getTechnicals()]);
  if (!universe.length || !snap) return null;
  // Worked out once per snapshot, not once per visitor.
  if (last?.snap !== snap || last.universe !== universe) last = { snap, universe, results: runScans(universe, snap) };
  return last;
}

export function asOfLabel(t: number): string {
  return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}
