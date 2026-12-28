import type { Payouts } from "@/lib/payouts";

/** One company or fund in the shared file (lib/book.ts), the same for every visitor. */
export type BookStock = {
  /** Name, and line of work or kind of fund. */
  n: string; c: string;
  /** Last price, move today and over a year in percent. */
  p: number; d: number | null; y: number | null;
  /** Latest quarter's profit against a year ago, in percent. */
  e: number | null;
  /** Caution lists it is on, by id. */
  w?: string[];
  /** Watched by the exchange: what for, in words. */
  f?: string[];
  fund?: 1;
};
export type Book = {
  at: string;
  stocks: Record<string, BookStock>;
  nifty: { days: string[]; closes: number[] };
  payouts: Record<string, Payouts>;
  isin: Record<string, string>;
  was: Record<string, string>;
};

/** `s` is our symbol, or the broker's own words when we do not follow it. */
export type Trade = { s: string; day: string; buy: boolean; q: number; p: number };
export type Held = { s: string; q: number; a: number };
/** A row that was not used, and why. */
export type Left = { line: number; what: string; why: string };
export type FileNote = { name: string; kind: "held" | "trades"; rows: number; day: string };
export type Saved = { v: 1; held: Held[]; /** The day the holdings were read, for splits since. */ heldOn?: string; trades: Trade[]; files: FileNote[]; left: Left[]; sample?: true };
export const NOTHING: Saved = { v: 1, held: [], trades: [], files: [], left: [] };
