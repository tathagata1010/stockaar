import { FileText } from "lucide-react";
import { Fold, Folds } from "@/components/ui/Fold";
import type { FilingDocument } from "@/lib/guidance";
import type { DocNote } from "@/lib/guidance/document";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * The company's own filings. Those we have read show what is in them, each point opening
 * to the lines it came from; the rest are links.
 */
export function ReadItYourself({ documents, notes, summarised }: { documents: FilingDocument[]; notes: Record<string, DocNote>; /** Its own address can be on the company's website, so the time it was filed counts too. */ summarised?: { url: string; at: string } }) {
  if (!documents.length) return null;
  const read = documents.filter((d) => notes[d.url]);
  const rest = documents.filter((d) => !notes[d.url]);
  const card = (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">Read it yourself</h3>
      {read.length > 0 && (
        <ul className="mt-2 border-t border-border">
          {read.map((d) => {
            const n = notes[d.url];
            return (
              <li key={d.url} className="border-b border-hairline py-3">
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 text-sm hover:underline">
                  <FileText className="h-4 w-4 shrink-0 t-muted" />
                  <span className="min-w-0 flex-1 truncate font-medium">{n.kind}</span>
                  <span className="shrink-0 t-muted">{day(d.at)}</span>
                </a>
                <p className="mt-1.5 pl-[26px] text-sm t-mid">{n.gist}</p>
                {n.points.length > 0 && (
                  <ul className="mt-1 space-y-1 pl-[26px]">
                    {n.points.map((p) => (
                      <li key={p.text}>
                        <details className="group text-sm">
                          <summary className="cursor-pointer list-none t-mid marker:hidden">
                            <span aria-hidden className="mr-1.5 t-muted">–</span>{p.text}
                            <span className="ml-1.5 whitespace-nowrap text-xs t-muted group-open:hidden">Where it says so</span>
                          </summary>
                          {p.said.map((i) => <p key={i} className="mt-1.5 border-l-2 border-border pl-3 t-muted">&ldquo;{n.said[i]}&rdquo;</p>)}
                        </details>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rest.length > 0 && (
        <ul className={`grid gap-x-12 border-t border-border sm:grid-cols-2 ${read.length ? "mt-4" : "mt-2"}`}>
          {rest.map((d) => (
            <li key={d.url} className="min-w-0 border-b border-hairline">
              <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 py-2.5 text-sm hover:underline">
                <FileText className="h-4 w-4 shrink-0 t-muted" />
                <span className="min-w-0 flex-1 truncate">{d.title}{summarised && (d.url === summarised.url || d.at === summarised.at) && <span className="t-muted">, summarised above</span>}</span>
                <span className="shrink-0 t-muted">{day(d.at)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {read.length > 0 && <p className="mt-2 t-caption">Summaries are written by AI from the document itself. A point is kept only if every figure in it appears in the lines it cites.</p>}
    </section>
  );
  // With the call summed up above it, this is for whoever wants the papers.
  return summarised ? <Folds><Fold title="Read it yourself" says={`${documents.length} ${documents.length === 1 ? "document" : "documents"} the company filed, the newest on ${day(documents.reduce((a, d) => (d.at > a ? d.at : a), ""))}`}>{card}</Fold></Folds> : card;
}
