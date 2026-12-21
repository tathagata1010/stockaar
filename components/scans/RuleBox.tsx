"use client";

import { useRef, useState } from "react";
import { FIELDS, MAX_RULE, readRule } from "@/lib/formula";

const EXAMPLES = ["roce > 20 and debt to equity < 0.3 and pe < 25", "profit growth 3years > growth priced in", "price < high price * 0.7 and piotroski score >= 7"];

/** Write a rule by hand, or paste one from Screener.in. Mistakes are explained before anything runs. */
export function RuleBox({ value, onApply }: { value: string; onApply: (rule: string) => void }) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  const [error, setError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  // Follow the address when it changes elsewhere, without losing what is being typed.
  if (value !== shown) { setShown(value); setText(value); setError(""); }

  function apply(next = text) {
    if (!next.trim()) { setError(""); onApply(""); return; }
    const rule = readRule(next);
    if (!rule.ok) { setError(rule.error); return; }
    setError("");
    onApply(rule.text);
  }
  function insert(name: string) {
    const el = box.current;
    const at = el?.selectionStart ?? text.length;
    const gap = at > 0 && !/[\s(]$/.test(text.slice(0, at)) ? " " : "";
    setText(`${text.slice(0, at)}${gap}${name} ${text.slice(at)}`);
    el?.focus();
  }

  return (
    <details className="rounded-lg border border-border" open={!!value}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Write your own rule</summary>
      <div className="border-t border-border p-4">
        <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
          <textarea
            ref={box}
            value={text}
            onChange={(e) => { setText(e.target.value); if (error) setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); apply(); } }}
            maxLength={MAX_RULE}
            rows={2}
            spellCheck={false}
            aria-label="Your rule"
            aria-invalid={!!error}
            placeholder="pe < 20 and roe > 15"
            className="w-full resize-y rounded-md border border-border-strong bg-card px-3 py-2 font-mono text-sm outline-none focus:border-brand"
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="submit" className="btn-brand">Run rule</button>
            <span role="alert" className="text-sm text-danger">{error}</span>
            {!error && <span className="text-sm t-muted">Use and, or, brackets and + - * /. Rules copied from Screener.in work too.</span>}
          </div>
        </form>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm t-muted">
          Try: {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => { setText(e); apply(e); }} className="text-left underline-offset-4 hover:text-fg hover:underline">{e}</button>)}
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm t-mid hover:underline">All {FIELDS.length} figures you can use</summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FIELDS.map((f) => (
              <button key={f.id} type="button" onClick={() => insert(f.label)} className="rounded-md border border-border px-2 py-1 text-sm hover:bg-bg-2">
                {f.label}{f.unit && <span className="t-muted"> ({f.unit})</span>}
              </button>
            ))}
          </div>
        </details>
      </div>
    </details>
  );
}
