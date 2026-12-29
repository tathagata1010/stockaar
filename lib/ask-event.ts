// The search box and the picture beside it reach the page separately, so they talk through
// the window. Each works without the other: `tell` says whether anyone was listening.

/** The box has an answer for the picture to show. */
export type Answered = { symbols: string[]; href: string };
/** The picture is asking one of its own questions, for the box to spell out. Empty text clears it. */
export type Asking = { id: string; text: string; /** Letter by letter, or at once. */ spell: boolean };
/** The box wants one of the picture's own questions. */
export type Choose = { id: string };
/** The picture shows this now, for the words beside it. `id` is empty for everyone. */
export type Showing = { id: string; n: number; /** How many of them rose. */ rose: number; /** By itself, not because someone chose it. */ playing: boolean };
type Events = { "stockaar:answered": Answered; "stockaar:asking": Asking; "stockaar:choose": Choose; "stockaar:showing": Showing };

export function tell<K extends keyof Events>(name: K, detail: Events[K]): boolean {
  return !window.dispatchEvent(new CustomEvent(name, { detail, cancelable: true }));
}
export function hear<K extends keyof Events>(name: K, then: (d: Events[K]) => void): () => void {
  const on = (e: Event) => { e.preventDefault(); then((e as CustomEvent<Events[K]>).detail); };
  window.addEventListener(name, on);
  return () => window.removeEventListener(name, on);
}

/** How long a question takes to spell out, in milliseconds. */
export const SPELL = 34;
export const spellTime = (text: string) => [...text].length * SPELL + 260;
