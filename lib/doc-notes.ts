// Plain summaries of press releases and investor presentations, keyed by the PDF's
// address. The bulk read ships with the code (doc-notes-seed.json, `npm run documents`),
// so it works without Redis; the hourly job adds new filings to the snapshot store.
import { cache } from "react";
import type { DocNote } from "./guidance/document";
import seed from "./doc-notes-seed.json";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";

const KEY = "doc-notes:v1";
const KEEP_SEC = 200 * 86_400;
const SEED = seed as unknown as Record<string, DocNote>;
let joined: { fresh: Record<string, DocNote>; out: Record<string, DocNote> } | null = null;

export const getDocNotes = cache(async (): Promise<Record<string, DocNote>> => {
  const fresh = await loadSnapshot<Record<string, DocNote>>(KEY, 600).catch(() => null);
  if (!fresh) return SEED;
  if (joined?.fresh !== fresh) joined = { fresh, out: { ...SEED, ...fresh } };
  return joined.out;
});

/** Called by the hourly job after it reads a new document. */
export async function saveDocNote(note: DocNote): Promise<void> {
  const fresh = (await loadSnapshot<Record<string, DocNote>>(KEY, 60).catch(() => null)) ?? {};
  if (fresh[note.url]) return;
  // Keep the newest few thousand; the seed holds the rest.
  const kept = Object.fromEntries(Object.entries({ ...fresh, [note.url]: note }).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 3000));
  await saveSnapshot(KEY, kept, KEEP_SEC, 600);
}
