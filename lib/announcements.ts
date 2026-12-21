// Company announcements to NSE, sorted into what an investor would want to know.
// Most filings are routine, so anything that is not recognised as news is dropped.
import { NSE_SYMBOLS } from "./nse-symbols";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";

export type AnnouncementKind = "results" | "orders" | "payout" | "deals" | "money" | "people" | "trouble" | "growth";

export const KINDS: { id: AnnouncementKind; label: string }[] = [
  { id: "results", label: "Results" },
  { id: "orders", label: "Orders won" },
  { id: "growth", label: "Expansion" },
  { id: "payout", label: "Dividend, bonus, split, buyback" },
  { id: "deals", label: "Acquisitions and sales" },
  { id: "money", label: "Raising money" },
  { id: "people", label: "Leadership changes" },
  { id: "trouble", label: "Trouble" },
];

export type Announcement = { id: string; symbol: string; company: string; kind: AnnouncementKind; text: string; url: string | null; at: string };

const ROUTINE =
  /trading window|newspaper|loss of share certificate|duplicate share|certificate under|regulation 7(4|6)|reg\. 7(4|6)|postal ballot|scrutini[sz]er|schedule of (analyst|investor)|analysts?\/institutional investor meet|con\.? ?call updates?|investor meet|book closure|compliance certificate|related party|shareholding pattern|esop|esos|employee stock option|allotment of (equity )?shares pursuant to (esop|exercise)|change in registered office|e-voting|annual report|agm|general meeting|copy of|intimation of board meeting|board meeting intimation|xbrl|clarification sought|investor complaints|deviation|monitoring agency/i;

// First match wins, so trouble is checked before anything that could dress it up.
const RULES: [AnnouncementKind, RegExp][] = [
  ["trouble", /\bfire\b|accident|disruption|default|insolvency|bankrupt|nclt|penalt|fraud|raid|search and seizure|show cause|resignation of (the )?(statutory )?auditor|downgrad|suspen(d|sion)|strike|lock ?out|litigation|dispute|cyber|closure of (the )?(plant|unit|factory)|fine (levied|imposed)|action\(s\) (initiated|taken)|orders? passed/i],
  ["results", /financial results?|unaudited|audited results|quarter(ly)? (ended|results)|outcome of board meeting.*result/i],
  ["payout", /dividend|bonus (issue|share)|stock split|sub-?division|buy ?back/i],
  ["orders", /(bags?|bagged|receiv|secur|award|won|wins).{0,60}(order|contract|project|letter of (award|intent|acceptance))|order (win|received|worth)|letter of (award|acceptance)|bagging\/receiving of orders/i],
  ["deals", /acqui(re|sition)|merger|amalgamation|demerger|slump sale|divest|sale of (stake|undertaking|subsidiary)|scheme of arrangement|joint venture|takeover/i],
  ["money", /qualified institution|\bqip\b|rights issue|preferential (issue|allotment)|fund ?rais|raising of funds|debentures?|\bncds?\b|issue of (bonds|securities)/i],
  ["people", /(appoint|resign|retire|cessation|change in).{0,80}(director|chief|ceo|cfo|managing|chairman|chairperson|key managerial|company secretary)|change in (director|management)/i],
  ["growth", /capacity|expansion|commission(ed|ing)|commencement of (commercial )?production|new (plant|facility|factory|product|store)|launch|approval from|usfda|patent|partnership|\bmou\b|memorandum of understanding|agreement with/i],
];

export function classify(subject: string, body: string): AnnouncementKind | null {
  const all = `${subject} ${body}`;
  for (const [kind, re] of RULES) {
    if (!re.test(all)) continue;
    // A routine notice that merely mentions a keyword stays routine, unless it reports trouble.
    return kind !== "trouble" && ROUTINE.test(all) ? null : kind;
  }
  return null;
}

/** "X Limited has informed the Exchange regarding Y" says nothing until Y. */
export function tidy(body: string, company: string): string {
  const t = body
    .replace(/\s+/g, " ")
    .replace(new RegExp(`^${company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "")
    .replace(/^.{0,80}?\bhas (informed|intimated|submitted to) (the )?(stock )?exchanges?\s*(about|regarding|that|,)?\s*/i, "")
    .replace(/\s*\(sub-?para[^)]*\)/gi, "")
    .replace(/\bCompany s\b/g, "Company's")
    .replace(/^['"“”]+|['"“”]+$/g, "")
    .trim();
  return t ? t[0].toUpperCase() + t.slice(1) : body;
}

// NSE publishes this feed for programs to read. It holds one day, so the archive is
// built up here: each visit and each news crawl adds whatever is new.
const FEED = "https://nsearchives.nseindia.com/content/RSS/Online_announcements.xml";
const KEY = "announcements:v2";
export const KEEP_DAYS = 14;
const MAX_ITEMS = 2000;
const FRESH_MS = 10 * 60_000;

type Archive = { since: string; checkedAt: number; items: Announcement[] };

const decode = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&(#39|apos);/g, "'").replace(/&amp;/g, "&");
const field = (item: string, name: string) => decode(item.match(new RegExp(`<${name}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`))?.[1] ?? "").trim();
const plain = (name: string) => name.toLowerCase().replace(/\(.*?\)/g, "").replace(/\b(limited|ltd|the)\b/g, "").replace(/[^a-z0-9]/g, "");
// "Railtel Corporation of India" and "RailTel" are one company, so endings are ignored too.
const core = (name: string) => plain(name.replace(/\s+(limited|ltd\.?)$/i, "").replace(/\s+(corporation|company)?(\s*(of\s+)?india)?$/i, ""));
const BY_NAME = new Map(NSE_SYMBOLS.map((e) => [plain(e.name), e.symbol]));
const BY_CORE = new Map<string, string>();
for (const e of NSE_SYMBOLS) BY_CORE.set(core(e.name), BY_CORE.has(core(e.name)) ? "" : e.symbol);

/** The feed has no ticker, so it comes from the company name, or else from the start of the file name. */
function symbolOf(company: string, url: string): string {
  return BY_NAME.get(plain(company)) ?? (BY_CORE.get(core(company)) || null) ?? url.match(/\/corporate\/([A-Za-z0-9&-]+?)_\d{6,}/)?.[1].toUpperCase() ?? "";
}

export function parseFeed(xml: string): Announcement[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]): Announcement[] => {
    const company = field(item, "title");
    const url = field(item, "link");
    const [body, subject = ""] = field(item, "description").split("|SUBJECT:");
    const at = new Date(`${field(item, "pubDate").replace(/-/g, " ")} GMT+0530`);
    const kind = classify(subject.trim(), body);
    if (!kind || !company || !url.startsWith("https://") || Number.isNaN(at.getTime())) return [];
    return [{ id: url, symbol: symbolOf(company, url), company: company.replace(/\s+(Limited|Ltd\.?)$/i, ""), kind, text: tidy(body, company).slice(0, 280), url, at: at.toISOString() }];
  });
}

/** Newest first, without repeats. Companies often file the same news two or three times. */
export function merge(old: Announcement[], fresh: Announcement[], now: number): Announcement[] {
  const oldest = new Date(now - KEEP_DAYS * 86_400_000).toISOString();
  const seen = new Set<string>();
  return [...fresh, ...old]
    .filter((a) => a.at >= oldest)
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((a) => {
      const twin = `${a.company}|${a.kind}|${a.text.slice(0, 60).toLowerCase()}|${a.at.slice(0, 10)}`;
      if (seen.has(a.id) || seen.has(twin)) return false;
      seen.add(a.id).add(twin);
      return true;
    })
    .slice(0, MAX_ITEMS);
}

let collecting: Promise<Archive | null> | null = null;

export function collectAnnouncements(): Promise<Archive | null> {
  return (collecting ??= collect().finally(() => { collecting = null; }));
}

async function collect(): Promise<Archive | null> {
  const archive = await loadSnapshot<Archive>(KEY, FRESH_MS / 1000);
  const now = Date.now();
  if (archive && now - archive.checkedAt < FRESH_MS) return archive;
  try {
    const res = await fetch(FEED, { headers: { "User-Agent": "Mozilla/5.0" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const fresh = parseFeed(await res.text());
    const next: Archive = { since: archive?.since ?? new Date(now).toISOString(), checkedAt: now, items: merge(archive?.items ?? [], fresh, now) };
    await saveSnapshot(KEY, next, KEEP_DAYS * 86_400, FRESH_MS / 1000);
    return next;
  } catch (e) {
    console.warn("[announcements]", (e as Error).message);
    return archive;
  }
}

/** Null when NSE does not answer, so pages can say that instead of "nothing happened". */
export async function getAnnouncements(symbol?: string): Promise<{ items: Announcement[]; since: string } | null> {
  const archive = await collectAnnouncements();
  if (!archive) return null;
  const start = new Date(Math.max(Date.parse(archive.since), Date.now() - KEEP_DAYS * 86_400_000)).toISOString();
  return { since: start, items: symbol ? archive.items.filter((a) => a.symbol === symbol) : archive.items };
}
