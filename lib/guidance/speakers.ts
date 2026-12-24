// Who said what on an earnings call. A transcript mixes management, analysts and the
// operator, and an analyst's guess ("users are up almost 50%, I think") must never be
// shown as something the company said. Names come from the transcript itself: the
// management list on its first pages, and the operator's introductions of each analyst.
import { squash } from "./transcripts";

export type Turn = { who: "management" | "analyst" | "operator"; name: string; text: string };

const NAME = "[A-Z][\\w.'’-]*(?:[ \\t]+(?:[A-Z][\\w.'’-]*|\\([^)\\n]{1,30}\\))){0,4}";
const SPEAKS = new RegExp(`^[ \\t]*(${NAME})[ \\t]*(?::|–:|-:)`, "gm");
const OPERATOR = /^(?:the )?(?:moderator|operator|coordinator|host|conference (?:operator|call operator))$/i;
/** Page headers with a colon, which would otherwise cut a speaker off mid-answer. */
const FURNITURE = /^(?:data )?classification$|^(?:confidential|internal|public|page|source|note)$/i;
const LETTER = /^(?:ref|sub|tel|fax|symbol|encl|date|place|dear|cin|email|management|participants|security code|scrip code|registered office|corporate office)\b/i;
const TITLE = /^(?:mr|mrs|ms|miss|dr|shri|smt|prof)\.?\s+/i;
const ROLE = /\b(?:chairman|chairperson|founder|promoter|director|chief|ceo|cfo|coo|cto|cmo|president|vice president|head|officer|secretary|manager|investor relations|partner|controller|treasurer|md)\b/i;
const INTRODUCED = new RegExp(`(?:line of|question(?:s)? (?:is|are|comes?|will be)? ?(?:from|by)|(?:next|first|last) (?:question )?(?:is|we have|participant is))\\s+(?:the line of\\s+)?((?:(?:Mr|Mrs|Ms|Dr)\\.?\\s+)?[A-Z][\\w'’-]*(?:\\s+[A-Z][\\w.'’-]*){0,3})`, "g");

const plain = (n: string) => n.replace(TITLE, "").replace(/\([^)]*\)/g, "").replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
/** "Nidhesh Jain" and "Nidhesh" are one person; "Lalit Bimani" is a typing slip for "Lalit Bhimani". */
function same(a: string, b: string): boolean {
  if (a === b) return true;
  const [x, y] = [a.split(" "), b.split(" ")];
  if (x[0] !== y[0] || x[0].length < 3) return false;
  if (x.length === 1 || y.length === 1) return true;
  const [p, q] = [x.at(-1)!, y.at(-1)!];
  return p.slice(0, 2) === q.slice(0, 2) || p.at(0) === q.at(0) && Math.abs(p.length - q.length) <= 2;
}
const isIn = (list: string[], name: string) => list.some((n) => same(n, name));

const TITLED = new RegExp(`\\b(?:Mr|Mrs|Ms|Dr|Shri|Smt|MR|MRS|MS|DR|SHRI|SMT)\\b\\.?\\s*(${NAME})`, "g");
const OUTSIDER = /\b(?:moderator|analysts?|host(?:ed)?|securities|broking|capital markets|institutional equities|research)\b/i;

/** People the front pages list with a post in the company: "Mr. Ishan Bansal – Co-Founder and CFO". */
function namesWithRoles(front: string): string[] {
  const out: string[] = [];
  const add = (name: string, around: string) => { const n = plain(name); if (n.split(" ").length > 1 && ROLE.test(around) && !OUTSIDER.test(around)) out.push(n); };
  const titled = [...front.matchAll(TITLED)];
  titled.forEach((m, i) => add(m[1], front.slice(m.index! + m[0].length, Math.min(titled[i + 1]?.index ?? Infinity, m.index! + m[0].length + 130))));
  // The same without a title: "Ishan Bansal – CFO" or "Ishan Bansal, CFO" on a line of its own.
  for (const line of front.split("\n")) {
    const m = line.match(new RegExp(`^\\s*(?:management|representatives|participants|speakers)?\\s*:?\\s*(${NAME})\\s*[-–—,:(]\\s*(.{2,120})$`, "i"));
    if (m) add(m[1], m[2]);
  }
  return out;
}

/** The turns of a call in order, or null when the text does not mark its speakers. */
export function turnsOf(text: string): Turn[] | null {
  let marks = [...text.matchAll(SPEAKS)].map((m) => ({ name: m[1].replace(/\s+/g, " ").trim(), at: m.index!, from: m.index! + m[0].length })).filter((m) => !FURNITURE.test(m.name));
  if (marks.length < 6) return null;
  // The covering letter and the contents page come first ("Ref:", "Tel:"); the call opens
  // with the operator, or else with the first name that speaks again later.
  const opens = marks.findIndex((m) => OPERATOR.test(m.name));
  const again = marks.findIndex((m, i) => marks.slice(i + 1).some((o) => plain(o.name) === plain(m.name)) && !LETTER.test(m.name));
  const begin = opens >= 0 ? opens : Math.max(0, again);
  const frontEnds = Math.max(marks[begin].at, 2500);
  marks = marks.slice(begin);
  const count = new Map<string, number>();
  for (const m of marks) count.set(plain(m.name), (count.get(plain(m.name)) ?? 0) + 1);

  // Analysts, as the operator introduces them.
  const analysts = [...squash(text).matchAll(INTRODUCED)].map((m) => plain(m[1])).filter((n) => n.length > 2);
  // Management, as listed before the call starts: "Mr. Ishan Bansal – Co-Founder and CFO".
  const front = text.slice(0, frontEnds);
  const listed = namesWithRoles(front);

  const firstQuestion = squash(text.slice(0, marks.at(-1)!.at)).search(INTRODUCED) >= 0;
  let asking = false;
  const someListed = marks.some((m) => isIn(listed, plain(m.name)));
  const roles = new Map<string, Turn["who"]>();
  const roleOf = (name: string, said: string): Turn["who"] | null => {
    const n = plain(name);
    if (OPERATOR.test(n)) return "operator";
    if (/^(?:company )?management$/.test(n)) return "management";
    if (roles.has(n)) return roles.get(n)!;
    const who: Turn["who"] | null = isIn(listed, n) && !analysts.includes(n) ? "management"
      : isIn(analysts, n) ? "analyst"
      // Without a list, someone who speaks before the questions start is presenting. With
      // one, it is more often the broker hosting the call.
      : !someListed && firstQuestion && !asking && (count.get(n) ?? 0) >= 2 && !said.includes("?") ? "management"
      : null;
    if (who) roles.set(n, who);
    return who;
  };

  const raw = marks.map((m, i) => ({ name: m.name, text: squash(text.slice(m.from, marks[i + 1]?.at ?? text.length)) }));
  const turns: Turn[] = [];
  const unknown: { i: number; n: string; text: string }[] = [];
  for (const t of raw) {
    if (OPERATOR.test(plain(t.name)) && /question/i.test(t.text) && /line of|from|first question|ask questions? now|begin/i.test(t.text) && turns.length > 0) asking = true;
    const who = roleOf(t.name, t.text);
    if (!who) unknown.push({ i: turns.length, n: plain(t.name), text: t.text });
    turns.push({ who: who ?? "analyst", name: t.name, text: t.text });
  }
  // Whoever is left: people who mostly ask are analysts, people who mostly answer at
  // length are management. A name seen once stays an analyst, so a doubt never becomes a quote.
  for (const n of new Set(unknown.map((u) => u.n))) {
    const own = unknown.filter((u) => u.n === n);
    const asks = own.filter((u) => u.text.includes("?")).length / own.length;
    const words = own.reduce((sum, u) => sum + u.text.split(" ").length, 0) / own.length;
    if ((own.length >= 3 && asks < 0.25 && words > 45) || (own.length >= 4 && words > 90)) for (const u of own) turns[u.i].who = "management";
  }
  return turns.some((t) => t.who === "management" && t.text.length > 400) ? turns : null;
}

/** Only what management said, or the whole text when its speakers are not marked. */
export function managementText(text: string): string {
  const turns = turnsOf(text);
  return turns ? turns.filter((t) => t.who === "management").map((t) => t.text).join("\n") : text;
}
