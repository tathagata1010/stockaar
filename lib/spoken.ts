// The words a voice says over a picture. A voice reads "₹308 Cr" as letters and "FY26" as a code,
// so figures are written out the way a person says them. Pure, so it can be tested.
import type { Scene } from "./story";

const MONTHS: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Sept: "September", Oct: "October", Nov: "November", Dec: "December" };
const UNITS: Record<string, string> = { "lakh cr": "lakh crore", cr: "crore", crore: "crore", "lakh crore": "lakh crore", l: "lakh", lakh: "lakh", k: "thousand" };
const plain = (n: string) => n.replace(/,/g, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

export function spoken(text: string): string {
  return text
    .replace(/[−–]/g, "-")
    .replace(/(-?)₹\s?([\d,]+(?:\.\d+)?)(?:\s?(lakh cr|lakh crore|crore|cr|lakh|l|k)\b)?/gi, (_, minus: string, n: string, unit?: string) => `${minus ? "minus " : ""}${plain(n)}${unit ? ` ${UNITS[unit.toLowerCase()]}` : ""} ${plain(n) === "1" && !unit ? "rupee" : "rupees"}`)
    .replace(/(^|[\s(])([+-])(\d[\d,.]*)%/g, (_, before: string, sign: string, n: string) => `${before}${sign === "+" ? "up" : "down"} ${plain(n)} percent`)
    .replace(/(\d)%/g, "$1 percent")
    .replace(/\bFY\s?(\d\d)\b/g, "financial year 20$1")
    .replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b/g, (_, d: string, m: string) => `${d} ${MONTHS[m]}`)
    .replace(/\bP\/E\b/g, "price to earnings").replace(/\s*&\s*/g, " and ").replace(/(\d),(?=\d)/g, "$1")
    .replace(/\s+/g, " ").trim();
}

const NUMBER = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const joined = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
/** What is said over one picture, a sentence at a time, so that a pause can carry on where it stopped. */
export function script(scene: Scene, intro?: string): string[] {
  const out: string[] = intro ? [intro] : [];
  if (scene.kind === "verdict") {
    const fine = scene.answers.filter((a) => a.good === true), look = scene.answers.filter((a) => a.good === false), ask = (q: string) => q.replace(/\?$/, "").replace(/^./, (c) => c.toLowerCase());
    out.push(`${NUMBER[fine.length] ?? fine.length} of our ${(NUMBER[scene.answers.length] ?? String(scene.answers.length)).toLowerCase()} checks ${fine.length === 1 ? "looks" : "look"} fine.`);
    if (look.length) out.push(`Worth a closer look: ${joined(look.map((a) => ask(a.question)))}.`);
    out.push("These are fixed rules, not advice.");
  } else {
    out.push(`${scene.says}.`);
    if (scene.kind === "list") out.push(...scene.rows.slice(0, 3).map((r) => `${r.name}, ${r.value}.`));
    if (scene.note) out.push(...(scene.note.match(/[^.!?]+(?:\.\d[^.!?]*)*[.!?]*/g) ?? [scene.note]));
  }
  // What a dot stands for, which accounts were read and what the index did are for the eye. A minute is long to listen.
  return out.filter((s) => /[a-z0-9]/i.test(s) && !/^\s*(Each dot is|Filed for|FY\d\d accounts|By market value|Its (sales|income) by business|The dots are|What is left after all|Its shareholders' money beside|The Nifty 50 (rose|fell|hardly))/.test(s)).map((s) => spoken(s).replace(/\.{2,}$/, ".").replace(/^./, (c) => c.toUpperCase()));
}
/** Roughly how long that takes to say, in milliseconds, measured on a real voice. It only paces the bar; the voice itself says when it is done. */
export const takes = (lines: string[]) => 400 + lines.reduce((ms, l) => ms + l.length * 75 + (l.match(/[.!?:](?=\s|$)/g)?.length ?? 1) * 380, 0);
