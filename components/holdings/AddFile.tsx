"use client";

import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { keep, loadBook, today } from "@/components/holdings/store";
import { addRead, finderFor, readPasted, readSheets } from "@/lib/holdings/read";
import { SAMPLE } from "@/lib/holdings/sample";
import { openFile, readText } from "@/lib/holdings/sheets";
import type { Saved } from "@/lib/holdings/types";
import { cn } from "@/lib/utils";

const MOST = 8 * 1024 * 1024;
const BROKERS = [
  { name: "Zerodha", trades: "Console, then Reports, then Tradebook. It gives one year at a time, so download each year and add them all.", held: "Console, then Portfolio, then Holdings, then Download." },
  { name: "Groww", trades: "Your profile, then Reports, then the order history for stocks.", held: "Your profile, then Reports, then the holdings statement for stocks." },
  { name: "Upstox", trades: "Your account page, then Reports, then the trade report.", held: "Your account page, then Reports, then Holdings." },
  { name: "Angel One", trades: "Reports, then Trade history.", held: "Reports, then the holdings statement." },
  { name: "Another", trades: "Look under Reports for a trade book, trade history or order history.", held: "Look under Reports or Portfolio for a holdings statement." },
];

/** Reads files here on the device and keeps what they say. */
export function useAdd(saved: Saved) {
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState<string[]>([]), [done, setDone] = useState(""), [same, setSame] = useState<string[]>([]);
  async function work(job: (book: NonNullable<Awaited<ReturnType<typeof loadBook>>>) => Promise<{ next: Saved; wrong: string[]; done: string; /** Files that held nothing new. */ same?: string[] }>) {
    setBusy(true); setWrong([]); setDone(""); setSame([]);
    const book = await loadBook();
    if (!book) setWrong(["Prices did not load, so the file could not be matched to companies. Check your connection and try again."]);
    else {
      const r = await job(book);
      setWrong(r.wrong); setDone(r.done); setSame(r.same ?? []);
      if (r.done && !keep(r.next)) setWrong([...r.wrong, "This browser does not keep data, so it will be gone when you close the page."]);
    }
    setBusy(false);
  }
  // Copied at once: the browser empties the list as soon as the input is reset or the drop ends.
  const files = (list: FileList | File[]) => { const chosen = Array.from(list).slice(0, 20); return work(async (book) => {
    const find = finderFor(book), wrong: string[] = [], same: string[] = [];
    let next = saved, trades = 0, held = 0;
    for (const f of chosen) {
      if (f.size > MOST) { wrong.push(`${f.name} is too large to be a broker's report.`); continue; }
      const open = await openFile(f.name, await f.arrayBuffer());
      if ("error" in open) { wrong.push(`${f.name}: ${open.error}`); continue; }
      const got = readSheets(open.sheets, find);
      if (!got) { wrong.push(`${f.name}: there is no table here with a company, a number of shares and a price.`); continue; }
      if (!got.held.length && !got.trades.length) { wrong.push(`${f.name}: every row was left out. ${got.left[0] ? `The first is ${got.left[0].why}.` : ""}`); continue; }
      const had = next.sample ? 0 : next.trades.length;
      next = addRead(next, got, f.name, today());
      trades += next.trades.length - had; held += got.held.length;
      if (got.kind === "trades" && next.trades.length === had) same.push(`${f.name}: every trade in it was here already.`);
    }
    return { next, wrong, same, done: [trades && `${trades} ${trades === 1 ? "trade" : "trades"}`, held && `${held} ${held === 1 ? "holding" : "holdings"}`].filter(Boolean).join(" and ") };
  }); };
  const paste = (text: string) => work(async (book) => {
    const got = readPasted(readText(text), finderFor(book));
    return got ? { next: addRead(saved, got, "Typed in", today()), wrong: [], done: `${got.held.length + got.trades.length} rows` } : { next: saved, wrong: ["Write one holding on a line: the company, the number of shares and the price you paid."], done: "" };
  });
  return { busy, wrong, done, same, files, paste, sample: () => { setWrong([]); setDone(""); keep(SAMPLE); } };
}

export function AddFile({ saved, first = false }: { saved: Saved; /** Nothing has been added yet. */ first?: boolean }) {
  const { busy, wrong, done, same, files, paste, sample } = useAdd(saved);
  const [over, setOver] = useState(false), [broker, setBroker] = useState(0), [typing, setTyping] = useState(false), [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null), b = BROKERS[broker];
  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length && !busy) void files(e.dataTransfer.files); }}
        className={cn("rounded-lg border border-dashed p-4 text-center transition-colors sm:p-5", over ? "border-mark bg-bg-2" : "border-border-strong")}
      >
        <input ref={input} type="file" multiple accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv" className="hidden" onChange={(e) => { if (e.target.files?.length) void files(e.target.files); e.target.value = ""; }} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-brand !min-h-11 w-full sm:w-auto">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} {busy ? "Reading" : "Add your broker's file"}</button>
        <p className="mt-2 text-sm t-muted">Excel or CSV, as many as you like<span className="max-sm:hidden">, or drop them here</span></p>
      </div>
      <div aria-live="polite" className="text-sm">
        {done && !first && <p className="mt-3 t-mid">Added {done}.</p>}
        {same.map((x) => <p key={x} className="mt-3 t-mid">{x}</p>)}
        {wrong.map((x) => <p key={x} className="mt-3 text-danger">{x}</p>)}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 max-sm:[&>*]:flex-1">
        <button type="button" aria-expanded={typing} onClick={() => setTyping((t) => !t)} className="btn-ghost !min-h-11">Type them in</button>
        {first && <button type="button" onClick={sample} className="btn-ghost !min-h-11">See a sample</button>}
      </div>
      {typing && (
        <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void paste(text); }}>
          <label htmlFor="typed" className="text-sm t-mid">One on a line: company, shares, price paid</label>
          <textarea id="typed" value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={"ITC, 100, 410\nInfosys, 20, 1450"} className="mt-1.5 w-full rounded-md border border-border-strong bg-card p-3 text-base outline-none focus:border-brand sm:text-sm" />
          <button type="submit" disabled={busy || !text.trim()} className="btn-brand mt-2 !min-h-11 disabled:opacity-50">Add these</button>
        </form>
      )}
      <div className="mt-5 border-t border-hairline pt-4">
        <h3 className="t-h3">Where your broker keeps them</h3>
        <div role="group" aria-label="Broker" className="-mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">{BROKERS.map((x, i) => <button key={x.name} type="button" className="pill shrink-0" aria-pressed={i === broker} onClick={() => setBroker(i)}>{x.name}</button>)}</div>
        <dl className="mt-3 grid gap-3 text-sm leading-relaxed sm:grid-cols-2">
          <div><dt className="font-medium">Trades <span className="font-normal t-muted">for your yearly return</span></dt><dd className="t-mid">{b.trades}</dd></div>
          <div><dt className="font-medium">Holdings <span className="font-normal t-muted">for what you own now</span></dt><dd className="t-mid">{b.held}</dd></div>
        </dl>
      </div>
    </div>
  );
}
