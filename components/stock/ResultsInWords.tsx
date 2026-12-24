import { Check, CircleAlert, Minus } from "lucide-react";
import type { Line } from "@/lib/results-in-words";

/** The results in a few sentences, above the bars and tables that hold the same figures. */
export function ResultsInWords({ lines }: { lines: Line[] }) {
  if (!lines.length) return null;
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">In plain words</h3>
      <ul className="mt-2 border-t border-border">
        {lines.map((l) => (
          <li key={l.topic} className="grid grid-cols-[20px_1fr] gap-x-2 border-b border-hairline py-2.5 text-sm sm:grid-cols-[20px_120px_1fr]">
            <span className="pt-0.5">
              {l.good === true ? <Check className="h-4 w-4 text-accent" aria-label="Good sign" /> : l.good === false ? <CircleAlert className="h-4 w-4 text-warning" aria-label="Worth a closer look" /> : <Minus className="h-4 w-4 text-muted" aria-label="Neither good nor bad" />}
            </span>
            <span className="font-medium">{l.topic}</span>
            <span className="col-start-2 t-mid sm:col-start-3">{l.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 t-caption">Worked out from the reported figures by fixed rules, not written by AI.</p>
    </section>
  );
}
