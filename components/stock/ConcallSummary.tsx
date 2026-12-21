import { AlertTriangle, Check, FileText } from "lucide-react";
import type { Bullet, Concall, Expectation } from "@/lib/guidance/concall";
import type { FilingDocument } from "@/lib/guidance";
import { OUTLOOKS, type Outlook } from "@/lib/outlook-view";
import { QUALITIES, type Quality } from "@/lib/result-quality";
import { cn } from "@/lib/utils";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const CHANGE: Record<string, { label: string; tone: string }> = {
  raised: { label: "Raised", tone: "font-medium" },
  cut: { label: "Cut", tone: "font-medium text-warning" },
  kept: { label: "Kept", tone: "t-muted" },
  new: { label: "New", tone: "t-muted" },
};

/**
 * The latest earnings call on one screen. Each line opens to the exact sentence it
 * came from, so nobody has to take a summary on trust.
 */
export function ConcallSummary({ call, outlook, quality, documents }: { call: Concall | null; outlook: Outlook | null; quality: Quality | null; documents: FilingDocument[] }) {
  if (!call) {
    return (
      <div className="space-y-6">
        <p className="text-sm t-muted">We have not found a recent call transcript for this company. Many companies post only a recording, and some hold no calls.</p>
        <Documents documents={documents} />
      </div>
    );
  }
  const view = outlook && OUTLOOKS.find((o) => o.value === outlook.view);
  const grade = quality && QUALITIES.find((q) => q.value === quality);
  const changed = call.outlook.filter((o) => o.change && o.change !== "new").length;
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm t-mid">
          {call.kind === "call" ? "Earnings call" : "Investor presentation"} filed on {day(call.at)} ·{" "}
          <a href={call.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-fg">{call.kind === "call" ? "Read the transcript" : "Open the presentation"}</a>
        </p>
        <ul className="mt-4 space-y-2.5">
          {call.headline.map((b) => (
            <li key={b.text} className="flex items-start gap-3">
              {b.good === false ? <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warning" aria-label="Concern" /> : <Check className="mt-1 h-4 w-4 shrink-0" aria-label="Good news" />}
              <Said bullet={b} call={call} className="text-lg font-medium" />
            </li>
          ))}
        </ul>
      </div>

      <dl className="grid gap-x-10 gap-y-4 border-y border-border py-4 text-sm sm:grid-cols-3">
        <Measure label="Management tone" value={view?.label ?? "Not enough said"} note={view?.means} />
        <Measure label="Quarter's results" value={grade?.label ?? "Not reported yet"} note={grade?.means} />
        <Measure label="Analysts said congratulations" value={call.congrats === 1 ? "Once" : `${call.congrats} times`} note="Counted in the transcript. A rough sign of how the room felt." />
      </dl>

      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        <Group title="What happened" items={call.results} call={call} />
        <div>
          <h3 className="t-h3">What they expect</h3>
          {call.previousAt && <p className="mt-0.5 text-sm t-muted">{changed ? `Against the call of ${day(call.previousAt)}` : `Nothing here repeats the call of ${day(call.previousAt)}`}</p>}
          {call.outlook.length ? (
            <ul className="mt-2 border-t border-border">
              {call.outlook.map((o) => <ExpectationRow key={o.text} o={o} call={call} />)}
            </ul>
          ) : <p className="mt-2 text-sm t-muted">No figures for the future in this call.</p>}
        </div>
        <Group title="What will drive growth" items={call.drivers} call={call} />
        <Group title="Problems they admitted" items={call.risks} call={call} warn />
      </div>

      {call.dodged.length > 0 && (
        <div>
          <h3 className="t-h3">Questions they did not answer</h3>
          <p className="mt-0.5 text-sm t-muted">Asked by analysts on the call. Open one to see the question and the reply.</p>
          <ul className="mt-2 border-t border-border">
            {call.dodged.map((d) => (
              <li key={d.text} className="border-b border-hairline py-2.5 text-sm">
                <details className="group">
                  <summary className="cursor-pointer list-none font-medium underline-offset-4 hover:underline">{d.text}</summary>
                  <p className="mt-2 t-mid"><span className="t-label">Asked</span> &ldquo;{d.question}&rdquo;</p>
                  {d.said.map((i) => <p key={i} className="mt-1 t-mid"><span className="t-label">Reply</span> &ldquo;{call.said[i]}&rdquo;</p>)}
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="max-w-3xl t-caption">
        Software wrote these lines from the transcript. A line is kept only if every figure in it appears in the sentences it cites, and each one opens to those sentences. Tone and the results grade come from fixed rules, not from the software&apos;s opinion.
      </p>
      <Documents documents={documents} />
    </div>
  );
}

function Measure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="t-label">{label}</dt>
      <dd className="mt-0.5 text-base font-medium">{value}</dd>
      {note && <dd className="t-caption">{note}</dd>}
    </div>
  );
}

function Group({ title, items, call, warn = false }: { title: string; items: Bullet[]; call: Concall; warn?: boolean }) {
  return (
    <div>
      <h3 className="t-h3">{title}</h3>
      {items.length ? (
        <ul className="mt-2 border-t border-border">
          {items.map((b) => (
            <li key={b.text} className="flex items-start gap-2.5 border-b border-hairline py-2.5 text-sm">
              {warn && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />}
              <Said bullet={b} call={call} className="font-medium" />
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm t-muted">Nothing clear on this in the call.</p>}
    </div>
  );
}

function ExpectationRow({ o, call }: { o: Expectation; call: Concall }) {
  const change = o.change ? CHANGE[o.change] : null;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-hairline py-2.5 text-sm">
      <Said bullet={o} call={call} className="font-medium" />
      {change && <span className={cn("text-right", change.tone)}>{change.label}</span>}
      {o.before && o.change !== "new" && <span className="col-span-2 t-caption">Last call: {o.before}</span>}
    </li>
  );
}

/** A line that opens to the words it was written from. */
function Said({ bullet, call, className }: { bullet: Bullet; call: Concall; className?: string }) {
  return (
    <details className="group min-w-0 flex-1">
      <summary className={cn("cursor-pointer list-none underline-offset-4 hover:underline", className)}>
        {bullet.text}
        <span className="ml-1.5 whitespace-nowrap text-xs font-normal t-muted group-open:hidden">What was said</span>
      </summary>
      {bullet.said.map((i) => <p key={i} className="mt-1.5 border-l-2 border-border pl-3 text-sm font-normal t-mid">&ldquo;{call.said[i]}&rdquo;</p>)}
    </details>
  );
}

function Documents({ documents }: { documents: FilingDocument[] }) {
  if (!documents.length) return null;
  return (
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
  );
}
