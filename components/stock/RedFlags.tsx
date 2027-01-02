import { Check, Flag, Minus } from "lucide-react";
import { flagsOf, type AccountCheck } from "@/lib/red-flags";

/** What stands out in the accounts, each with the company's numbers, the reason and the rule. */
export function RedFlags({ checks }: { checks: AccountCheck[] }) {
  const flags = flagsOf(checks);
  const rest = checks.filter((c) => !c.flagged);
  const clear = rest.filter((c) => c.flagged === false).length;
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">{flags.length === 0 ? "Nothing odd in the accounts" : flags.length === 1 ? "One thing in the accounts to ask about" : `${flags.length} things in the accounts to ask about`}</h3>
      <p className="mt-0.5 text-sm t-muted">
        {flags.length + clear} checks on the yearly accounts. {flags.length ? "A flag is a question to ask, not proof that something is wrong." : "Passing them does not prove the accounts are right."}
      </p>
      {flags.length > 0 && (
        <ul className="mt-3 border-t border-border">
          {flags.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 border-b border-hairline py-3 text-sm">
              <Flag className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-label="Flagged" />
              <span className="min-w-0">
                <span className="block font-medium">{c.title}</span>
                <span className="block">{c.found}</span>
                <span className="mt-0.5 block t-muted">{c.why}</span>
                <span className="mt-0.5 block t-caption">{c.rule}.</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <details open={!flags.length} className="group border-b border-hairline">
        <summary className="cursor-pointer py-3 text-sm font-medium hover:underline">{clear} checks it passed, and the rule for each</summary>
        <ul className="grid gap-x-12 pb-3 md:grid-cols-2">
          {rest.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 py-2 text-sm">
              {c.flagged === false ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-label="Passed" /> : <Minus className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-label="Not known" />}
              <span className="min-w-0"><span className="font-medium">{c.title}</span><span className="block t-muted">{c.found}</span><span className="block t-caption">{c.rule}.</span></span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
