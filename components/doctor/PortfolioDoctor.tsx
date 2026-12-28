"use client";

import { useState, useCallback, useEffect } from "react";
import { Loader2, FileText, Stethoscope, RotateCcw, CheckCircle2 } from "lucide-react";
import { hasAny, loadBook, today, useSaved } from "@/components/holdings/store";
import { workOut } from "@/lib/holdings/work";
import { parseHoldingsCsv } from "@/lib/doctor/portfolio";
import type { Holding, Diagnosis } from "@/lib/doctor/schema";
import type { AnalysisSummary, CsvParseResult } from "@/lib/doctor/portfolio";
import { UploadDropzone } from "./UploadDropzone";
import { CsvDropzone } from "./CsvDropzone";
import { HoldingsEditor } from "./HoldingsEditor";
import { DiagnosisReport } from "./DiagnosisReport";

const ANON_GATE_KEY = "sb:doctorUsedAnon";
const ANON_DAILY_LIMIT = 3;

type Stage = "input" | "review" | "report";

type DiagnoseResponse = {
  importId: string | null;
  diagnosis: Diagnosis;
  analysis: AnalysisSummary;
  source: "llm" | "cache" | "fallback";
};

const SAMPLE_CSV = `RELIANCE,10,2400
TCS,5,3500
HDFCBANK,15,1450
INFY,8,1600`;

export function PortfolioDoctor() {
  const [stage, setStage] = useState<Stage>("input");
  const [mode, setMode] = useState<"screenshot" | "csv">("screenshot");
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [unresolvedRows, setUnresolvedRows] = useState<string[]>([]);
  const [importSource, setImportSource] = useState<"screenshot" | "csv" | "manual">("manual");
  const [csvImport, setCsvImport] = useState<{ detected: CsvParseResult["detected"]; warnings: string[] } | null>(null);

  const [report, setReport] = useState<DiagnoseResponse | null>(null);

  // Holdings already added on the portfolio page need not be typed in again.
  const saved = useSaved(), kept = hasAny(saved) && !saved.sample;
  const useKept = useCallback(async () => {
    if (!hasAny(saved)) return;
    setBusy(true);
    setError(null);
    const book = await loadBook();
    setBusy(false);
    if (!book) { setError("Your holdings could not be opened just now. Try again in a minute."); return; }
    setHoldings(workOut(saved, book, () => undefined, today()).holdings.slice(0, 100).map((h) => ({ symbol: h.s, qty: +h.q.toFixed(3), avg: +h.a.toFixed(2) })));
    setUnresolvedRows([]);
    setImportSource("csv");
    setCsvImport(null);
    setStage("review");
  }, [saved]);
  useEffect(() => { if (kept && new URLSearchParams(window.location.search).get("from") === "portfolio") void useKept(); }, [kept, useKept]);

  const handleImage = useCallback(async (base64: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tools/doctor/parse-screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      const parsed: Holding[] = json.holdings ?? [];
      if (parsed.length === 0 && (json.unresolvedRows ?? []).length === 0) {
        throw new Error("No holdings detected. Try a clearer screenshot or use CSV paste.");
      }
      setHoldings(parsed);
      setUnresolvedRows(json.unresolvedRows ?? []);
      setImportSource("screenshot");
      setStage("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "OCR failed");
    } finally {
      setBusy(false);
    }
  }, []);

  const handleCsvText = useCallback((text: string) => {
    setError(null);
    const result = parseHoldingsCsv(text);
    if (result.holdings.length === 0) {
      setError(result.errors[0] ?? "No holdings found in CSV. Check the format and try again.");
      return;
    }
    setHoldings(result.holdings);
    setUnresolvedRows([]);
    setImportSource("csv");
    setCsvImport({ detected: result.detected, warnings: result.warnings });
    setStage("review");
  }, []);

  const handleCsvSubmit = () => {
    if (!csv.trim()) {
      setError("Paste rows or upload a file.");
      return;
    }
    handleCsvText(csv);
  };

  const validHoldings = holdings.filter((h) => h.symbol && h.qty > 0 && h.avg > 0);

  const handleDiagnose = async () => {
    if (validHoldings.length === 0) {
      setError("Need at least 1 valid holding.");
      return;
    }
    if (typeof window !== "undefined" && Number(localStorage.getItem(ANON_GATE_KEY) ?? "0") >= ANON_DAILY_LIMIT) {
      setError("Free anon limit reached — sign up to keep diagnosing.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tools/doctor/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ holdings: validHoldings, source: importSource }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      setReport(json);
      setStage("report");
      if (typeof window !== "undefined") {
        const used = Number(localStorage.getItem(ANON_GATE_KEY) ?? "0") + 1;
        localStorage.setItem(ANON_GATE_KEY, String(used));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Diagnosis failed");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setStage("input");
    setHoldings([]);
    setUnresolvedRows([]);
    setReport(null);
    setError(null);
    setCsv("");
    setCsvImport(null);
  };

  if (stage === "report" && report) {
    return (
      <div className="mt-6 space-y-4">
        <button onClick={reset} className="btn-ghost inline-flex items-center gap-2 text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          Diagnose another portfolio
        </button>
        <DiagnosisReport
          diagnosis={report.diagnosis}
          analysis={report.analysis}
          source={report.source}
        />
      </div>
    );
  }

  if (stage === "review") {
    return (
      <div className="mt-6 space-y-4">
        {csvImport && (
          <div className="card rounded-xl p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-accent">
                <CheckCircle2 className="h-3.5 w-3.5" /> Parsed {holdings.length} {holdings.length === 1 ? "holding" : "holdings"}
              </span>
              {csvImport.detected.hasHeader && csvImport.detected.columns ? (
                <span className="text-muted">
                  Detected columns:
                  {" "}<code className="rounded bg-bg/40 px-1.5 py-0.5">{csvImport.detected.columns.symbol}</code>
                  {" → symbol · "}
                  <code className="rounded bg-bg/40 px-1.5 py-0.5">{csvImport.detected.columns.qty}</code>
                  {" → qty · "}
                  <code className="rounded bg-bg/40 px-1.5 py-0.5">{csvImport.detected.columns.avg}</code>
                  {" → avg"}
                </span>
              ) : (
                <span className="text-muted">Positional format (SYMBOL,QTY,AVG)</span>
              )}
              {csvImport.detected.skippedRows > 0 && (
                <span className="text-muted">· skipped {csvImport.detected.skippedRows} non-holding {csvImport.detected.skippedRows === 1 ? "row" : "rows"}</span>
              )}
            </div>
            {csvImport.warnings.length > 0 && (
              <ul className="mt-2 list-inside list-disc space-y-0.5 text-xs text-muted">
                {csvImport.warnings.slice(0, 3).map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}
          </div>
        )}
        <HoldingsEditor
          value={holdings}
          unresolvedRows={unresolvedRows}
          onChange={setHoldings}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleDiagnose}
            disabled={busy || validHoldings.length === 0}
            className="btn-brand inline-flex items-center gap-2 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stethoscope className="h-4 w-4" />}
            {busy ? "Diagnosing…" : `Diagnose ${validHoldings.length} holdings`}
          </button>
          <button onClick={reset} className="btn-ghost text-xs">
            Start over
          </button>
        </div>
        {error && (
          <div className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        {kept && <button type="button" onClick={() => void useKept()} disabled={busy} className="btn-brand !min-h-11 w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stethoscope className="h-4 w-4" />} Use the holdings from your portfolio</button>}
        <div className="seg" role="group" aria-label="How to add holdings">
          <button type="button" aria-pressed={mode === "screenshot"} onClick={() => setMode("screenshot")}>Screenshot</button>
          <button type="button" aria-pressed={mode === "csv"} onClick={() => setMode("csv")}>File or text</button>
        </div>
        {mode === "screenshot" ? (
          <UploadDropzone onImage={handleImage} busy={busy} />
        ) : (
          <div className="space-y-3">
            <CsvDropzone onText={handleCsvText} busy={busy} />
            <div className="card p-5">
              <h2 className="text-sm font-semibold">Or paste rows directly</h2>
              <p className="mt-1 text-xs text-muted">
                Works with broker exports (headers auto-detected) or the simple <code className="rounded bg-card px-1.5 py-0.5">SYMBOL,QTY,AVG</code> format.
              </p>
              <textarea
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                rows={8}
                placeholder={SAMPLE_CSV}
                className="mt-3 w-full card bg-bg/40 p-3 font-mono text-sm focus:border-brand focus:outline-none"
              />
              <div className="mt-3 flex gap-2">
                <button
                  onClick={handleCsvSubmit}
                  disabled={!csv.trim()}
                  className="btn-brand inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <FileText className="h-4 w-4" />
                  Continue
                </button>
                <button onClick={() => setCsv(SAMPLE_CSV)} className="btn-ghost text-xs">
                  Try sample
                </button>
              </div>
            </div>
          </div>
        )}
        {error && (
          <div className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}
      </div>

      <aside className="card p-5">
        <h2 className="t-h3">What you will see</h2>
        <dl className="mt-3 divide-y divide-hairline text-sm">
          {[
            ["A score out of 100", "How well spread your money is, and how sturdy the companies are"],
            ["The two or three things that matter", "Said plainly, the way a friend who reads accounts would"],
            ["Where you are exposed", "Too much in one stock, one sector or one business group"],
            ["You against the Nifty 50", "Which sectors you hold more of, and less of"],
            ["Each holding's weak points", "Price, debt and profit, with the figures behind them"],
          ].map(([what, means]) => <div key={what} className="py-2.5"><dt className="font-medium">{what}</dt><dd className="t-mid">{means}</dd></div>)}
        </dl>
        <p className="mt-4 text-xs t-muted">Only the holdings are sent, to fetch prices and run the check. We never store screenshots. Not investment advice.</p>
      </aside>
    </div>
  );
}
