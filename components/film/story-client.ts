import type { Story } from "@/lib/story";
import { today } from "@/components/desk/useDesk";

const kept = new Map<string, Promise<Story | null>>();
/** A company's story, asked for once per visit. A failed request may be tried again. */
export function storyOf(symbol: string): Promise<Story | null> {
  const had = kept.get(symbol);
  if (had) return had;
  const work = fetch(`/api/story/${encodeURIComponent(symbol)}`).then(async (r) => (r.ok ? ((await r.json()).data as Story) : null)).catch(() => null);
  kept.set(symbol, work);
  void work.then((s) => { if (!s) kept.delete(symbol); });
  return work;
}

const KEY = "stockaar:films:v1";
/** Companies whose story was seen to the end today. Kept in this browser only. */
export function watched(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); return v?.day === today() && Array.isArray(v.ids) ? v.ids : []; } catch { return []; }
}
export function markWatched(symbol: string): string[] {
  const ids = [...new Set([...watched(), symbol])];
  try { localStorage.setItem(KEY, JSON.stringify({ day: today(), ids })); } catch { /* storage is off */ }
  return ids;
}
