// The three cards at the end of a page. They start as the ones that follow from it for anyone
// (lib/journeys.ts) and give way, one place at a time, to where this person really goes.
import { ignored, liking, usuallyNext, type Learnt } from "./learner";
import type { FeatureId, Step } from "./journeys";

/** Pages that are about something in particular, so there is no one place to send someone. */
const NO_PLACE: FeatureId[] = ["stock", "you", "today"];
export type Placed = Step & { mark?: string };

export function stepsFor(usual: Step[], { here, round, learnt, now, all, why }: { /** The tool this page belongs to. */ here?: FeatureId; /** The next stop on their daily round. */ round?: FeatureId | null; learnt: Learnt | null; now: number; /** Every tool that could stand in. */ all: FeatureId[]; why: (id: FeatureId) => string }): Placed[] {
  const said = (id: FeatureId, other: string) => usual.find((s) => s.to === id)?.why ?? other;
  const habit = learnt ? usuallyNext(learnt, here, here ? [...NO_PLACE, here] : NO_PLACE) : null, first = habit ?? round ?? null;
  const lead: Placed[] = habit ? [{ to: habit, why: said(habit, why(habit)), mark: "Where you usually go next" }] : round ? [{ to: round, why: said(round, "You usually open this one too, and have not yet today"), mark: "Next on your round" }] : [];
  const rest = usual.filter((s) => s.to !== first).slice(0, usual.length - lead.length);
  if (!learnt) return [...lead, ...rest];
  // One that has been passed over many times makes room for a tool they like, or one they have not met.
  const taken = new Set<FeatureId>([...NO_PLACE, ...(here ? [here] : []), ...lead.map((s) => s.to), ...rest.map((s) => s.to)]);
  const spare = all.filter((id) => !taken.has(id) && !ignored(learnt, id, now)).sort((a, b) => liking(learnt, b, now) - liking(learnt, a, now));
  return [...lead, ...rest.map((s): Placed => { if (!ignored(learnt, s.to, now)) return s; const id = spare.shift(); return id ? { to: id, why: why(id), mark: "Picked for you" } : s; })];
}
