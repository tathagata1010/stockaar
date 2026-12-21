import { FileText } from "lucide-react";
import type { FilingDocument } from "@/lib/guidance";
import { OUTLOOKS, topicOf, type Outlook } from "@/lib/outlook-view";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const WAY: Record<string, string> = { up: "Up", down: "Down", flat: "No change", mixed: "Mixed" };
const rupees = (t: string) => t.replace(/\b(?:INR|Rs\.?)\s*(?=\d)/gi, "₹");

/** What management said it expects, in its own words, with the filing one click away. */
export function ManagementOutlook({ outlook, documents }: { outlook: Outlook | null; documents: FilingDocument[] }) {
  return (
    <div className="space-y-8">
      {outlook ? <Expectations o={outlook} /> : <p className="text-sm t-muted">We have not found a recent call transcript with figures for this company.</p>}
      {documents.length > 0 && (
        <div>
          <h3 className="t-h3">Read it yourself</h3>
          <ul className="mt-2 grid gap-x-12 border-t border-border sm:grid-cols-2">
            {documents.map((d) => (
              <li key={d.url} className="min-w-0 border-b border-hairline">
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 py-2.5 text-sm hover:underline">
                  <FileText className="h-4 w-4 shrink-0 t-muted" />
                  <span className="min-w-0 flex-1 truncate">{d.title}</span>
                  <span className="shrink-0 t-muted">{day(d.at)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Expectations({ o }: { o: Outlook }) {
  const view = OUTLOOKS.find((v) => v.value === o.view)!;
  return (
    <div>
      <p className="text-lg"><span className="font-semibold">{view.label}</span> <span className="text-sm t-mid">{view.means}.</span></p>
      <p className="mt-1 text-sm t-muted">{o.ups} pointing up, {o.downs} pointing down, from {o.kind === "call" ? "the call filed on" : o.kind === "presentation" ? "the presentation filed on" : "filings up to"} {day(o.at)}</p>
      <ul className="mt-4 border-t border-border">
        {o.items.map((i) => (
          <li key={i.quote} className="grid gap-x-6 gap-y-1 border-b border-hairline py-3 text-sm sm:grid-cols-[150px_minmax(0,1fr)]">
            <div>
              <span className="font-medium">{topicOf(i.metric)}</span>
              <span className={i.direction === "down" ? "block text-warning" : "block t-muted"}>{WAY[i.direction] ?? "Mixed"}{i.timeframe ? `, ${i.timeframe}` : ""}</span>
            </div>
            <div className="min-w-0">
              {i.value_text && <p className="font-medium">{rupees(i.value_text)}</p>}
              <p className="break-words t-mid">&ldquo;{i.quote}&rdquo;</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 max-w-3xl t-caption">
        Software picks the sentences and labels them, so a few labels will be wrong. The words are copied from the filing. Companies often miss what they expect.
        {o.url && <> <a href={o.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-fg">Open the filing</a></>}
      </p>
    </div>
  );
}
