// Opens a broker's file in the browser: CSV, Excel, or a web page saved as .xls, which is what
// several brokers send. Written out here because the libraries for it weigh more than this whole page.

export type Sheet = string[][];
export type Opened = { sheets: Sheet[] } | { error: string };
const MOST = 40_000_000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const plain = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => (e[0] === "#" ? String.fromCodePoint(Math.min(0x10ffff, parseInt(e.slice(/x/i.test(e[1]) ? 2 : 1), /x/i.test(e[1]) ? 16 : 10) || 32)) : ENTITIES[e.toLowerCase()] ?? all));

/** Rows of a text file. A quoted cell may hold the separator or a line break. */
export function readText(text: string): Sheet {
  const t = text.replace(/^\uFEFF/, ""), first = t.split(/\r?\n/).slice(0, 12).join("\n");
  const by = [",", "\t", ";", "|"].map((d) => ({ d, n: first.split(d).length })).sort((a, b) => b.n - a.n)[0].d;
  const rows: Sheet = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === by) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows;
}

function readHtml(text: string): Sheet[] {
  return [...text.matchAll(/<table[\s\S]*?<\/table>/gi)].map((t) =>
    [...t[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) => [...r[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => plain(c[1].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim())));
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const parts: Uint8Array[] = [], reader = stream.getReader();
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    // A small file that unpacks into a huge one is broken, or meant to hang the page.
    if (size > MOST) { await reader.cancel(); throw new Error("too large"); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** The parts of a zip that `want` asks for, by name. */
async function unzip(bytes: Uint8Array, want: (name: string) => boolean): Promise<Map<string, string>> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = new Map<string, string>(), text = new TextDecoder();
  let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0 && v.getUint32(at, true) === 0x02014b50; i--) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nameLen = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true), name = text.decode(bytes.subarray(at + 46, at + 46 + nameLen));
    if (want(name)) {
      const start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), body = bytes.subarray(start, start + size);
      out.set(name, text.decode(how === 0 ? body : await inflate(body)));
    }
    at += 46 + nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}

const columnOf = (ref: string) => [...ref.replace(/\d+$/, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const words = (xml: string) => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => plain(m[1])).join("");

async function readExcel(bytes: Uint8Array): Promise<Sheet[]> {
  const parts = await unzip(bytes, (n) => /^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i.test(n));
  const shared = [...(parts.get("xl/sharedStrings.xml") ?? "").matchAll(/<(?:\w+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => words(m[1]));
  // In the order the tabs stand in, which is not always the order of the files.
  const target = new Map([...(parts.get("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map((m) => [/\bId="([^"]*)"/.exec(m[0])?.[1] ?? "", /\bTarget="([^"]*)"/.exec(m[0])?.[1] ?? ""]));
  const listed = [...(parts.get("xl/workbook.xml") ?? "").matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)].map((m) => target.get(/\b\w+:id="([^"]*)"/.exec(m[0])?.[1] ?? "")).filter((t): t is string => !!t).map((t) => (t.startsWith("/") ? t.slice(1) : `xl/${t}`)).filter((n) => parts.has(n));
  const names = listed.length ? listed : [...parts.keys()].filter((n) => /worksheets\//i.test(n)).sort();
  return names.map((n) => {
    const rows: Sheet = [];
    for (const r of parts.get(n)!.matchAll(/<(?:\w+:)?row(\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const row: string[] = [];
      for (const c of r[2].matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = /\br="([A-Z]+\d+)"/.exec(c[1] ?? "")?.[1], type = /\bt="(\w+)"/.exec(c[1] ?? "")?.[1], v = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2] ?? "")?.[1];
        const at = ref ? columnOf(ref) : row.length;
        if (at > 200) continue;
        while (row.length < at) row.push("");
        row[at] = (type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? words(c[2] ?? "") : plain(v ?? "")).trim();
      }
      // The row's own number, so that "line 14" is line 14 in Excel too.
      const line = Number(/\br="(\d+)"/.exec(r[1] ?? "")?.[1]);
      while (line && rows.length < Math.min(line - 1, rows.length + 500)) rows.push([]);
      rows.push(row);
    }
    return rows;
  });
}

export async function openFile(name: string, buffer: ArrayBuffer): Promise<Opened> {
  const b = new Uint8Array(buffer), starts = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (!b.length) return { error: "The file is empty." };
  if (starts(0x25, 0x50, 0x44, 0x46)) return { error: "This is a PDF. Download the same report as Excel or CSV and add that." };
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) return { error: "This is an old kind of Excel file, or one with a password. Open it, save it as .xlsx or .csv, and add that." };
  try {
    if (starts(0x50, 0x4b)) {
      const sheets = await readExcel(b);
      return sheets.some((s) => s.length) ? { sheets } : { error: "There is no table in this Excel file." };
    }
  } catch {
    return { error: "This Excel file could not be opened. Save it as .csv and try again." };
  }
  const text = new TextDecoder(starts(0xff, 0xfe) ? "utf-16le" : "utf-8").decode(b);
  if (/<table/i.test(text)) return { sheets: readHtml(text) };
  if (/\u0000/.test(text.slice(0, 2000))) return { error: `This is not a table. Add the Excel or CSV file from your broker.` };
  return { sheets: [readText(text)] };
}
