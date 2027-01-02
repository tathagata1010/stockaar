// PDF text extraction for NSE filings.
//
// NSE attchmntText is just a 1-sentence regulatory blurb. The real content
// (concall transcripts, investor decks, business updates) lives in the PDF at
// `pdf_url`. This module downloads the PDF and runs pdf-parse to get the text.
// Image-based PDFs (scanned transcripts) return little/no text — those filings
// will be marked `skipped` and would need OCR (phase 3 follow-up).
//
// pdf-parse is lazy-imported because pdfjs-dist references browser globals
// (DOMMatrix, Path2D) at module load. Eager import would crash any server
// route that transitively imports this file (e.g. the /guidance read page).

import { NSE_SITE } from "../nse-site";

const PDF_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
  Accept: "application/pdf,*/*",
  Referer: `${NSE_SITE}/`,
};

// Cap PDF download to ~10 MB; transcripts/decks rarely exceed this and bigger
// files are usually appendices we don't need.
const MAX_BYTES = 10 * 1024 * 1024;
/** A call transcript is worth waiting for: some are scans or carry the company's letterhead on every page. */
const MAX_TRANSCRIPT_BYTES = 30 * 1024 * 1024;

/** Letters some PDFs join and store as another sign: "porƞolio", "AŌer", "poteƟal". */
const JOINED: Record<string, string> = { "Ɵ": "ti", "Ʃ": "tt", "Ō": "ft", "ƞ": "tf", "Ư": "ff" };

/** Text as a person reads it: joined letters taken apart, and a bullet drawn from a symbol font made plain. */
export function plainLetters(text: string): string {
  return text
    .replace(/[ƟƩŌƞƯ]/g, (x) => JOINED[x])
    .replace(/(?<=[a-z])ą(?=[a-z])/g, "ff")
    .replace(/[\uE000-\uF8FF\uFFFD]/g, "•")
    .replace(/[\uFB00-\uFB06]/g, (x) => x.normalize("NFKD"))
    .replace(/\u00AD/g, "");
}

// Extract text from an already-fetched PDF buffer. Lazy-imports pdf-parse
// because pdfjs-dist references browser globals (DOMMatrix, Path2D) at module
// load — eager import would crash any server route that transitively imports
// this file. Shared between filings ingest and the research agent's read_url.
export async function extractPdfText(buf: ArrayBuffer): Promise<string | null> {
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try {
      const out = await parser.getText();
      return plainLetters(out.text || "").trim() || null;
    } finally {
      await parser.destroy().catch(() => {});
    }
  } catch (e) {
    console.warn("[pdf] parse error", e instanceof Error ? e.message : e);
    return null;
  }
}

/** `onMiss` tells a bulk script that the file was not read, which is not the same as no file. */
export async function fetchPdfText(url: string, onMiss?: OnMiss): Promise<string | null> {
  const buf = await fetchPdf(url, MAX_BYTES, onMiss);
  return buf && extractPdfText(buf);
}

type OnMiss = (why: "refused" | "failed") => void;
async function fetchPdf(url: string, maxBytes: number, onMiss?: OnMiss): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url, {
      headers: PDF_HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.warn(`[pdf] ${res.status} ${url}`);
      if (res.status === 403 || res.status === 429) onMiss?.("refused");
      else if (res.status >= 500) onMiss?.("failed");
      return null;
    }
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("pdf") && !url.toLowerCase().endsWith(".pdf")) {
      return null;
    }
    const buf = await res.arrayBuffer();
    // A refusal can also arrive as a web page with status 200, under the PDF's own name.
    if (/^\s*</.test(new TextDecoder("latin1").decode(buf.slice(0, 64)))) {
      onMiss?.("refused");
      return null;
    }
    if (buf.byteLength > maxBytes) {
      console.warn(`[pdf] too large ${buf.byteLength}B ${url}`);
      return null;
    }
    return buf;
  } catch (e) {
    console.warn("[pdf] error", url, e instanceof Error ? e.message : e);
    onMiss?.("failed");
    return null;
  }
}

/** Shorter than this is a covering letter, not a call. */
export const LETTER = 6000;
/** Outlook wraps the links in letters that were sent by email first, and some sites open a file inside a viewer page. */
function unwrap(url: string): string {
  try {
    const u = new URL(url);
    if (/safelinks\.protection\.outlook\.com$/i.test(u.hostname)) return u.searchParams.get("url") ?? url;
    const shown = u.searchParams.get("src");
    return shown && /\.pdf$/i.test(shown) ? new URL(shown.replace(/^~/, "/~").replace(/ /g, "+"), u).href : url;
  } catch { return url; }
}
/** A public web address. A letter is somebody else's text, so it cannot send us anywhere else. */
const isPublic = (url: string) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) && !u.port && !u.username && /\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|internal|localhost)$/i.test(u.hostname); } catch { return false; } };

/**
 * Where a covering letter says the transcript is. Many companies file one page that only
 * links to their own website. Addresses in the text are often broken over two lines.
 */
export function transcriptLinks(letter: string, links: string[] = []): string[] {
  const text = letter.replace(/\s+/g, " ").replace(/\b(https?)\s?:\s?\/\/\s?/gi, "$1://");
  const written = [...text.matchAll(/https?:\/\//gi)].flatMap((m) => {
    const rest = text.slice(m.index!, m.index! + 300);
    const file = rest.match(/^.*?\.pdf\b/i)?.[0];
    if (file && file.split(" ").length <= 4 && !/https?:/i.test(file.slice(8))) return [file.replace(/ /g, "")];
    const [head, next = ""] = rest.split(" ");
    return [(head.endsWith("-") ? head + next : head).replace(/[).,;]+$/, "")];
  });
  const all = [...new Set([...links, ...written].map(unwrap))].filter((u) => isPublic(u) && (/\.pdf\b/i.test(u) || /transcript|con-?call|conference-call|earnings|transcription/i.test(u) || /\/[^?#]*(investor|analyst|financial)/i.test(new URL(u).pathname)));
  // A file is better than a page that lists files, and one that says "transcript" is better still.
  const rank = (u: string) => (/\.pdf\b/i.test(u) ? 0 : 2) + (/transcript/i.test(u) ? 0 : /call|earnings/i.test(u) ? 1 : 2);
  return all.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}

const MONTH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Does the first part of the text name a day in the two months before it was filed? A link can lead to an older call. */
export function heldNear(text: string, filedAt: string): boolean {
  const filed = Date.parse(filedAt);
  const start = text.slice(0, 9000).toLowerCase();
  const days = [...start.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?[\s,.-]*(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,.'-]*(20\d\d)\b/g)].map((m) => Date.UTC(+m[3], MONTH.indexOf(m[2]), +m[1]))
    .concat([...start.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s.-]*(\d{1,2})(?:st|nd|rd|th)?[\s,.-]*(20\d\d)\b/g)].map((m) => Date.UTC(+m[3], MONTH.indexOf(m[1]), +m[2])))
    .concat([...start.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b/g)].map((m) => Date.UTC(+m[3], +m[2] - 1, +m[1])));
  return days.some((d) => filed - d > -3 * 86_400_000 && filed - d < 62 * 86_400_000);
}

/** The files on a listing page that are most likely this call, best first. The date inside each still decides. */
export function filesOnPage(html: string, page: string, filedAt: string): string[] {
  const filed = new Date(filedAt);
  const month = filed.getUTCMonth(), year = filed.getUTCFullYear();
  // A call filed in October to December is about the second quarter of the year ending next March.
  const quarter = month < 3 ? 3 : month < 6 ? 4 : month < 9 ? 1 : 2;
  const fy = (month < 3 || quarter === 4 ? year : year + 1) % 100;
  const q = new RegExp(`\\bq-?${quarter}|${["first", "second", "third", "fourth"][quarter - 1]} quarter`, "i");
  const y = new RegExp(`fy ?'?-?(?:20)?(?:${fy - 1}-)?${fy}\\b|20${fy - 1} ?[-–] ?(?:20)?${fy}\\b`, "i");
  const source = html.replace(/\\u002F/gi, "/").replace(/\\\//g, "/").replace(/&amp;/g, "&");
  const found = new Map<string, number>();
  for (const m of source.matchAll(/["'(]([^"'()<>\s][^"'()<>]*?\.pdf(?:\?[^"'()<>\s]*)?)["')]/gi)) {
    let url: string;
    try { url = unwrap(new URL(m[1].replace(/ /g, "%20"), page).href); } catch { continue; }
    const name = decodeURIComponent(m[1].split("/").pop()!.replace(/%(?![0-9a-f]{2})/gi, "%25")).replace(/[_+.]/g, " ");
    const near = `${name} ${source.slice(m.index!, m.index! + 400).replace(/<[^>]+>/g, " ")}`;
    if (!isPublic(url) || /press ?-?release|presentation|circular|polic(y|ies)|form ?-?mgt|recording/i.test(name) || !(/transcript/i.test(m[1] + near) || /transcript/i.test(page))) continue;
    const score = (/transcript|con-?call|earnings ?call|conference ?call/i.test(name) ? 3 : 0) + (q.test(name.replace(/([a-z])(q\d)/gi, "$1 $2")) ? 3 : q.test(near) ? 1 : 0) + (y.test(name) ? 3 : y.test(near) ? 1 : 0) + (m[1].includes(`${year}/${String(month + 1).padStart(2, "0")}`) || m[1].includes(`${year}-${String(month + 1).padStart(2, "0")}`) ? 2 : 0);
    if (score > (found.get(url) ?? -1)) found.set(url, score);
  }
  return [...found].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([u]) => u);
}

async function readWithLinks(buf: ArrayBuffer): Promise<{ text: string; links: string[] }> {
  const text = (await extractPdfText(buf.slice(0))) ?? "";
  if (text.length >= LETTER) return { text, links: [] };
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try {
      const info = await parser.getInfo({ parsePageInfo: true });
      return { text, links: (info.pages ?? []).slice(0, 4).flatMap((p) => (p.links ?? []).map((l) => l.url)).filter(Boolean) };
    } finally { await parser.destroy().catch(() => {}); }
  } catch { return { text, links: [] }; }
}

async function fromWebsite(url: string, filedAt: string): Promise<{ text: string; url: string } | null> {
  const get = async (at: string) => {
    const res = await fetch(at, { headers: { "User-Agent": PDF_HEADERS["User-Agent"], Accept: "application/pdf,text/html,*/*" }, cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const buf = res?.ok && isPublic(res.url || at) ? await res.arrayBuffer().catch(() => null) : null;
    return buf && buf.byteLength <= MAX_TRANSCRIPT_BYTES ? buf : null;
  };
  const isPdf = (b: ArrayBuffer) => new TextDecoder("latin1").decode(b.slice(0, 1024)).includes("%PDF");
  const read = async (at: string, buf: ArrayBuffer) => { const text = (await extractPdfText(buf)) ?? ""; return text.length >= LETTER && heldNear(text, filedAt) && /\bmoderator\b|conference call|earnings call|transcript/i.test(text.slice(0, 9000)) ? { text, url: at } : null; };
  const buf = await get(url);
  if (!buf) return null;
  if (isPdf(buf)) return read(url, buf);
  // A page about the call: its transcript is one more step away.
  const html = new TextDecoder().decode(buf.slice(0, 2_000_000));
  for (const f of filesOnPage(html, url, filedAt)) { const b = await get(f); const t = b && isPdf(b) ? await read(f, b) : null; if (t) return t; }
  return null;
}

/** The words of a call, from the filing or from where its covering letter says they are. */
export async function fetchTranscript(url: string, filedAt: string, onMiss?: OnMiss): Promise<{ text: string; url: string } | null> {
  const buf = await fetchPdf(url, MAX_TRANSCRIPT_BYTES, onMiss);
  if (!buf) return null;
  const { text, links } = await readWithLinks(buf);
  if (text.length >= LETTER) return { text, url };
  for (const link of transcriptLinks(text, links)) { const t = await fromWebsite(link, filedAt).catch(() => null); if (t) return t; }
  return text ? { text, url } : null;
}
