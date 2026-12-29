// Every calculator is one entry of this shape. The page, the picture, the search, the sitemap
// and the tests all read it, so a new one is a few lines of sums and words and nothing else.
import type { Ink } from "@/lib/dots";

export type Unit = "money" | "percent" | "years" | "months" | "number";
/** What is in the fields, as typed. */
export type Values = Record<string, string>;
/** What someone entered. Choices are words, everything else a number. */
export type Given = { n: (id: string) => number; c: (id: string) => string };
export type Field = {
  id: string; label: string; hint?: string;
  /** Left out while it makes no difference. */
  when?: (g: Given) => boolean;
} & (
  | { kind: Unit; start: number; min: number; max: number; step: number }
  | { kind: "choice"; start: string; options: [value: string, label: string][] }
  | { kind: "flows"; start: string }
  | { kind: "date"; start: string }
);
export type Part = { label: string; value: number; ink: Ink };
export type Answer = {
  /** The answer in one sentence. */
  says: string;
  /** The figure that is held still when two versions are compared. */
  main: { label: string; value: number; unit: Unit; /** More of it is worse, such as interest paid. */ less?: boolean };
  /** What a hundred dots stand for, and how they divide. */
  of?: string; parts?: Part[];
  lines: { label: string; value: string; strong?: boolean }[];
  /** Two amounts for each year, one on the other. */
  years?: { a: string; b: string; inks: [Ink, Ink]; rows: { at: string; a: number; b: number }[]; says?: string };
  /** One more thing worth knowing, worked out from the same figures. */
  also?: string;
};
export type GroupId = "grow" | "save" | "borrow" | "tax" | "plan" | "shares";
export type Calc = {
  id: string; group: GroupId; name: string;
  /** The question it answers, as someone would ask it. */
  asks: string;
  /** For search engines. */
  about: string;
  /** Words people type when they look for it. */
  also?: string;
  /** Where it lives, when not /calculators/<id>. */
  href?: string;
  fields: Field[];
  /** Ready-made starts: a home loan, a car loan. */
  starts?: { name: string; set: Record<string, number | string> }[];
  work: (g: Given) => Answer | { error: string };
  how: { q: string; a: string }[];
  /** A guide on this site that goes further. */
  read?: { label: string; href: string };
  next: { label: string; href: string; why: string }[];
};
