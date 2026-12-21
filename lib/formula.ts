// Lets people write their own rule, such as: pe < 20 and roe > 15
// It understands the names Screener.in uses, so a query copied from there works here.
// The text is parsed into a small tree and evaluated; nothing is ever run as code.
import type { FilterInput } from "./screen";

type Value = number | null;
export type Field = { id: string; label: string; unit?: string; names: string[]; column?: string; value: (c: FilterInput) => number | null | undefined };

const pct = (v: number | undefined) => (typeof v === "number" ? v * 100 : undefined);
const CR = 1e7;

export const FIELDS: Field[] = [
  { id: "price", label: "price", unit: "₹", names: ["current price", "share price", "cmp"], column: "p", value: (c) => c.row.quote?.lastPrice ?? c.t?.close },
  { id: "mcap", label: "market cap", unit: "₹ Cr", names: ["market capitalization", "market capitalisation", "marketcap", "mcap"], column: "mc", value: (c) => (c.row.fundamentals?.marketCap ? c.row.fundamentals.marketCap / CR : null) },
  { id: "pe", label: "pe", names: ["price to earning", "price to earnings", "p/e", "stock p/e", "pe ratio"], column: "pe", value: (c) => c.row.fundamentals?.trailingPE },
  { id: "pb", label: "price to book", names: ["price to book value", "p/b", "pb"], value: (c) => c.row.fundamentals?.priceToBook },
  { id: "eps", label: "eps", unit: "₹", names: ["earnings per share"], value: (c) => c.row.fundamentals?.trailingEps },
  { id: "yield", label: "dividend yield", unit: "%", names: ["div yield"], column: "dy", value: (c) => pct(c.row.fundamentals?.dividendYield) },
  { id: "fcfy", label: "cash yield", unit: "%", names: ["free cash flow yield", "fcf yield"], column: "fy", value: (c) => c.row.metrics?.fcfy },
  { id: "implied", label: "growth priced in", unit: "%", names: ["implied growth", "expected growth"], column: "ig", value: (c) => c.row.metrics?.implied },
  { id: "roe", label: "roe", unit: "%", names: ["return on equity"], column: "roe", value: (c) => pct(c.row.fundamentals?.returnOnEquity) },
  { id: "roce", label: "roce", unit: "%", names: ["return on capital employed", "return on capital"], column: "rc", value: (c) => c.row.metrics?.roce },
  { id: "roa", label: "roa", unit: "%", names: ["return on assets"], value: (c) => pct(c.row.fundamentals?.returnOnAssets) },
  { id: "de", label: "debt to equity", names: ["d/e", "debt/equity"], column: "deb", value: (c) => (typeof c.row.fundamentals?.debtToEquity === "number" ? c.row.fundamentals.debtToEquity / 100 : null) },
  { id: "icov", label: "interest coverage", names: ["interest coverage ratio", "interest cover"], value: (c) => c.row.metrics?.icov },
  { id: "opm", label: "operating margin", unit: "%", names: ["opm"], value: (c) => pct(c.row.fundamentals?.operatingMargin) },
  { id: "npm", label: "profit margin", unit: "%", names: ["npm", "net profit margin"], value: (c) => pct(c.row.fundamentals?.profitMargin) },
  { id: "cash", label: "cash from profit", unit: "%", names: ["cash conversion", "cfo to profit"], column: "cf", value: (c) => c.row.metrics?.cash },
  { id: "fscore", label: "piotroski score", names: ["piotroski", "f score", "f-score"], column: "fs", value: (c) => c.row.metrics?.fscore },
  { id: "salesg", label: "sales growth", unit: "%", names: ["yoy quarterly sales growth", "quarterly sales growth", "revenue growth"], column: "ry", value: (c) => pct(c.row.fundamentals?.revenueGrowth) },
  { id: "profitg", label: "profit growth", unit: "%", names: ["yoy quarterly profit growth", "quarterly profit growth", "earnings growth"], column: "ey", value: (c) => pct(c.row.fundamentals?.earningsGrowth) },
  { id: "sales3", label: "sales growth 3years", unit: "%", names: ["sales growth 3 years", "3 year sales growth"], column: "s3", value: (c) => c.row.metrics?.sales3 },
  { id: "profit3", label: "profit growth 3years", unit: "%", names: ["profit growth 3 years", "3 year profit growth"], column: "p3", value: (c) => c.row.metrics?.profit3 },
  { id: "r1m", label: "return 1 month", unit: "%", names: ["return over 1month", "1 month return"], column: "r1m", value: (c) => c.t?.r1m },
  { id: "r3m", label: "return 3 months", unit: "%", names: ["return over 3months", "3 month return"], column: "r3m", value: (c) => c.t?.r3m },
  { id: "r6m", label: "return 6 months", unit: "%", names: ["return over 6months", "6 month return"], column: "r6m", value: (c) => c.t?.r6m },
  { id: "r1y", label: "return 1 year", unit: "%", names: ["return over 1year", "1 year return"], column: "r1y", value: (c) => c.t?.r1y },
  { id: "strength", label: "strength", names: ["strength rating", "rs rating", "rs score"], column: "st", value: (c) => c.t?.strength },
  { id: "dma50", label: "dma 50", unit: "₹", names: ["50 dma", "50 day average"], value: (c) => c.t?.sma50 },
  { id: "dma200", label: "dma 200", unit: "₹", names: ["200 dma", "200 day average"], value: (c) => c.t?.sma200 },
  { id: "high", label: "high price", unit: "₹", names: ["52 week high", "year high"], value: (c) => c.row.quote?.yearHigh ?? c.row.fundamentals?.yearHigh },
  { id: "low", label: "low price", unit: "₹", names: ["52 week low", "year low"], value: (c) => c.row.quote?.yearLow ?? c.row.fundamentals?.yearLow },
  { id: "rsi", label: "rsi", names: [], column: "rsi", value: (c) => c.t?.rsi },
  { id: "vol", label: "volume ratio", names: ["volume against usual"], column: "vol", value: (c) => c.t?.volRatio },
];

const NAMES = FIELDS.flatMap((f) => [f.label, ...f.names].map((n) => ({ name: n, field: f }))).sort((a, b) => b.name.length - a.name.length);

type Op = "+" | "-" | "*" | "/" | ">" | "<" | ">=" | "<=" | "=" | "and" | "or" | "not" | "(" | ")";
type Token = { kind: "num"; value: number } | { kind: "field"; field: Field } | { kind: "op"; op: Op };
type Node =
  | { kind: "num"; value: number }
  | { kind: "field"; field: Field }
  | { kind: "math"; op: "+" | "-" | "*" | "/"; a: Node; b: Node }
  | { kind: "test"; op: ">" | "<" | ">=" | "<=" | "="; a: Node; b: Node }
  | { kind: "and" | "or"; a: Node; b: Node }
  | { kind: "not"; a: Node };

export const MAX_RULE = 500;
export type Rule = { ok: true; test: (c: FilterInput) => boolean; fields: Field[]; text: string } | { ok: false; error: string };

class RuleError extends Error {}

function tokens(input: string): Token[] {
  const s = input.replace(/\s+/g, " ").trim();
  const low = s.toLowerCase();
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    if (s[i] === " ") { i++; continue; }
    const two = s.slice(i, i + 2);
    if (two === ">=" || two === "<=") { out.push({ kind: "op", op: two }); i += 2; continue; }
    if (two === "&&") { out.push({ kind: "op", op: "and" }); i += 2; continue; }
    if (two === "||") { out.push({ kind: "op", op: "or" }); i += 2; continue; }
    if ("+-*/()<>=".includes(s[i])) { out.push({ kind: "op", op: s[i] as Op }); i++; continue; }
    if (s[i] === "≥" || s[i] === "≤") { out.push({ kind: "op", op: s[i] === "≥" ? ">=" : "<=" }); i++; continue; }
    if (s[i] === "₹" || s[i] === "%") { i++; continue; }
    // Field names come first, because some begin with a number: "50 dma".
    const hit = NAMES.find((n) => low.startsWith(n.name, i) && !/[a-z0-9]/.test(low[i + n.name.length] ?? " "));
    if (hit) { out.push({ kind: "field", field: hit.field }); i += hit.name.length; continue; }
    const num = s.slice(i).match(/^\d[\d,]*(?:\.\d+)?|^\.\d+/);
    if (num) {
      out.push({ kind: "num", value: Number(num[0].replace(/,/g, "")) });
      i += num[0].length;
      i += s.slice(i).match(/^ ?(?:cr|crore|crores|x)\b/i)?.[0].length ?? 0;
      continue;
    }
    const word = low.slice(i).match(/^(and|or|not)\b/)?.[1] as Op | undefined;
    if (word) { out.push({ kind: "op", op: word }); i += word.length; continue; }
    const unknown = s.slice(i).split(/[<>=()+*/]|\b(?:and|or|not)\b/i)[0].trim().slice(0, 40) || s[i];
    throw new RuleError(`We do not have "${unknown}".${nearest(unknown)}`);
  }
  return out;
}

function nearest(name: string): string {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const best = FIELDS.map((f) => ({ f, n: words.filter((w) => [f.label, ...f.names].some((x) => x.includes(w))).length })).sort((a, b) => b.n - a.n)[0];
  return best?.n ? ` Did you mean "${best.f.label}"?` : "";
}

/** Precedence, loosest first: or, and, not, comparison, plus and minus, times and divide. */
function parse(list: Token[]): Node {
  let at = 0;
  const isOp = (...ops: Op[]) => { const t = list[at]; return t?.kind === "op" && ops.includes(t.op); };
  const take = () => (list[at++] as { op: Op }).op;
  const isTest = (n: Node) => n.kind === "test" || n.kind === "and" || n.kind === "or" || n.kind === "not";
  const want = (n: Node, test: boolean) => {
    if (isTest(n) !== test) throw new RuleError(test ? "Each part needs a comparison, such as pe < 20." : "Compare figures with figures, such as price > dma 200.");
    return n;
  };

  function either(): Node { let a = both(); while (isOp("or")) { take(); a = { kind: "or", a: want(a, true), b: want(both(), true) }; } return a; }
  function both(): Node { let a = negate(); while (isOp("and")) { take(); a = { kind: "and", a: want(a, true), b: want(negate(), true) }; } return a; }
  function negate(): Node { if (isOp("not")) { take(); return { kind: "not", a: want(negate(), true) }; } return compare(); }
  function compare(): Node {
    const a = sum();
    if (!isOp(">", "<", ">=", "<=", "=")) return a;
    const op = take() as ">" | "<" | ">=" | "<=" | "=";
    return { kind: "test", op, a: want(a, false), b: want(sum(), false) };
  }
  function sum(): Node { let a = product(); while (isOp("+", "-")) { const op = take() as "+" | "-"; a = { kind: "math", op, a: want(a, false), b: want(product(), false) }; } return a; }
  function product(): Node { let a = one(); while (isOp("*", "/")) { const op = take() as "*" | "/"; a = { kind: "math", op, a: want(a, false), b: want(one(), false) }; } return a; }
  function one(): Node {
    const t = list[at];
    if (!t) throw new RuleError("The rule stops too early. Add what comes next.");
    if (t.kind === "num") { at++; return t; }
    if (t.kind === "field") { at++; return t; }
    if (t.op === "-") { at++; return { kind: "math", op: "-", a: { kind: "num", value: 0 }, b: one() }; }
    if (t.op === "(") {
      at++;
      const inner = either();
      if (!isOp(")")) throw new RuleError("A bracket is not closed.");
      at++;
      return inner;
    }
    throw new RuleError(`Something is missing before "${t.op}".`);
  }

  const tree = either();
  if (at < list.length) throw new RuleError("Join the parts with and, or.");
  return want(tree, true);
}

function figure(n: Node, c: FilterInput): Value {
  if (n.kind === "num") return n.value;
  if (n.kind === "field") { const v = n.field.value(c); return typeof v === "number" && Number.isFinite(v) ? v : null; }
  if (n.kind !== "math") return null;
  const a = figure(n.a, c);
  const b = figure(n.b, c);
  if (a === null || b === null) return null;
  if (n.op === "+") return a + b;
  if (n.op === "-") return a - b;
  if (n.op === "*") return a * b;
  return b === 0 ? null : a / b;
}

/** Null means "cannot tell", because a figure is missing. A company only passes on a clear yes. */
function truth(n: Node, c: FilterInput): boolean | null {
  if (n.kind === "not") { const a = truth(n.a, c); return a === null ? null : !a; }
  if (n.kind === "and" || n.kind === "or") {
    const a = truth(n.a, c);
    const b = truth(n.b, c);
    const decisive = n.kind === "or";
    if (a === decisive || b === decisive) return decisive;
    return a === null || b === null ? null : !decisive;
  }
  if (n.kind !== "test") return null;
  const a = figure(n.a, c);
  const b = figure(n.b, c);
  if (a === null || b === null) return null;
  if (n.op === ">") return a > b;
  if (n.op === "<") return a < b;
  if (n.op === ">=") return a >= b;
  if (n.op === "<=") return a <= b;
  return a === b;
}

export function readRule(text: string): Rule {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return { ok: false, error: "Write a rule first, such as pe < 20 and roe > 15." };
  if (clean.length > MAX_RULE) return { ok: false, error: `Keep the rule under ${MAX_RULE} characters.` };
  try {
    const list = tokens(clean);
    const tree = parse(list);
    const fields = [...new Set(list.flatMap((t) => (t.kind === "field" ? [t.field] : [])))];
    if (!fields.length) return { ok: false, error: "The rule does not mention any figure, such as pe or roe." };
    return { ok: true, test: (c) => truth(tree, c) === true, fields, text: clean };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message };
    // A rule nested thousands deep overflows the stack; the length limit makes that unlikely, not impossible.
    return { ok: false, error: "That rule could not be read. Try a simpler one." };
  }
}
