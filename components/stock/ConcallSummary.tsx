import { ReadItYourself } from "@/components/stock/ReadItYourself";
import type { DocNote } from "@/lib/guidance/document";
import { AlertTriangle, Check } from "lucide-react";
import type { Bullet, Concall, Expectation } from "@/lib/guidance/concall";
import { callHeldOn, type FilingDocument } from "@/lib/guidance";
import { OUTLOOKS, type Outlook } from "@/lib/outlook-view";
import { QUALITIES, type Quality } from "@/lib/result-quality";
import { StepScale } from "@/components/ui/MiniCharts";
import { Panel } from "@/components/ui/Panel";
import { cn } from "@/lib/utils";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
/** From the most careful to the most upbeat, left to right. */
const TONES = [...OUTLOOKS].reverse();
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
export function ConcallSummary({ call, outlook, quality, demerged, documents, notes }: { call: Concall | null; outlook: Outlook | null; quality: Quality | null; /** A business was split off this year, so results cannot be graded against last year's. */ demerged?: boolean; documents: FilingDocument[]; notes: Record<string, DocNote> }) {
  if (!call) {
    const held = callHeldOn(documents);
    return (
      <div className="space-y-4">
        <p className="card p-4 text-sm t-mid sm:p-5">
          {held
            ? `The last earnings call was filed on ${day(held.at)}. ${held.transcript ? "We have not summarised it yet; the transcript is below." : "We have the recording but not the transcript yet, so there is no summary. You can listen to it below."}`
            : `We have not found an earnings call filing from the past few months. Some companies hold no calls.${documents.length ? " What it has told investors is below." : ""}`}
        </p>
        <ReadItYourself documents={documents} notes={notes} />
      </div>
    );
  }
  const view = outlook && OUTLOOKS.find((o) => o.value === outlook.view);
  const grade = quality && QUALITIES.find((q) => q.value === quality);
  const changed = call.outlook.filter((o) => o.change && o.change !== "new").length;
  return (
    <div className="space-y-4">
      <Panel title="The call in one minute" lead={<>
        {call.kind === "call" ? "Earnings call" : "Investor presentation"} filed on {day(call.at)} ·{" "}
        <a href={call.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-fg">{call.kind === "call" ? "Read the transcript" : "Open the presentation"}</a>
      </>}>
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <ul className="space-y-3">
            {call.headline.map((b) => (
              <li key={b.text} className="flex items-start gap-3">
                {b.good === false ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 rounded-full bg-warning/10 p-1 text-warning" aria-label="Concern" /> : <Check className="mt-0.5 h-5 w-5 shrink-0 rounded-full bg-accent/10 p-1 text-accent" aria-label="Good news" />}
                <Said bullet={b} call={call} className="text-base font-medium leading-snug" />
              </li>
            ))}
          </ul>
          <dl className="space-y-3 text-sm">
            <Measure label="Management tone" value={view?.label ?? "Not enough said"} note={view?.means}>
              {view && <StepScale className="mt-2" steps={TONES.map((o) => o.label)} current={TONES.indexOf(view)} />}
            </Measure>
            <Measure label="Quarter's results" value={demerged ? "Not comparable" : grade?.label ?? "Not reported yet"} note={demerged ? "Part of the business was split off this year" : grade?.means} />
            {call.kind === "call" && <Measure label="Analysts said congratulations" value={call.congrats === 1 ? "Once" : call.congrats ? `${call.congrats} times` : "Not once"} note="Counted in the transcript. A rough sign of how the room felt." />}
          </dl>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Group title="What happened" items={call.results} call={call} />
        <Panel title="What they expect" lead={call.previousAt ? (changed ? `Compared with the call of ${day(call.previousAt)} where the same target has a figure in both` : `No target here has a figure to compare in the call of ${day(call.previousAt)}`) : undefined}>
          {call.outlook.length ? <ul>{call.outlook.map((o) => <ExpectationRow key={o.text} o={o} call={call} />)}</ul> : <p className="text-sm t-muted">No figures for the future in this call.</p>}
        </Panel>
        <Group title="What will drive growth" items={call.drivers} call={call} />
        <Group title="Problems they admitted" items={call.risks} call={call} warn />
      </div>

      {call.dodged.length > 0 && (
        <Panel title="Questions they did not answer" lead="Asked by analysts on the call. Open one to see the question and the reply.">
          <ul>
            {call.dodged.map((d) => (
              <li key={d.text} className="border-b border-hairline py-2.5 text-sm last:border-0">
                <details className="group">
                  <summary className="cursor-pointer list-none font-medium underline-offset-4 hover:underline">{d.text}</summary>
                  <p className="mt-2 t-mid"><span className="t-label">Asked</span> &ldquo;{d.question}&rdquo;</p>
                  {d.said.map((i) => <p key={i} className="mt-1 t-mid"><span className="t-label">Reply</span> &ldquo;{call.said[i]}&rdquo;</p>)}
                </details>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <ReadItYourself documents={documents} notes={notes} summarised={call} />
      <p className="max-w-3xl t-caption">
        Software wrote these lines from the {call.kind === "call" ? "transcript" : "presentation"}. A line is kept only if every figure in it appears in the sentences it cites, and each one opens to those sentences. Tone and the results grade come from fixed rules, not from the software&apos;s opinion.
      </p>
    </div>
  );
}

function Measure({ label, value, note, children }: { label: string; value: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-hairline bg-card-2 p-3">
      <dt className="t-label">{label}</dt>
      <dd className="mt-0.5 font-semibold">{value}</dd>
      {children && <dd>{children}</dd>}
      {note && <dd className="mt-1 t-caption">{note}</dd>}
    </div>
  );
}

function Group({ title, items, call, warn = false }: { title: string; items: Bullet[]; call: Concall; warn?: boolean }) {
  return (
    <Panel title={title}>
      {items.length ? (
        <ul>
          {items.map((b) => (
            <li key={b.text} className="flex items-start gap-2.5 border-b border-hairline py-2.5 text-sm first:pt-0 last:border-0 last:pb-0">
              {warn && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />}
              <Said bullet={b} call={call} className="font-medium" />
            </li>
          ))}
        </ul>
      ) : <p className="text-sm t-muted">Nothing clear on this in the call.</p>}
    </Panel>
  );
}

function ExpectationRow({ o, call }: { o: Expectation; call: Concall }) {
  // "New" is not shown: it only means no match was found in the last call, not that nothing was said.
  const change = o.change && o.change !== "new" ? CHANGE[o.change] : null;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-hairline py-2.5 text-sm first:pt-0 last:border-0 last:pb-0">
      <Said bullet={o} call={call} className="font-medium" />
      {change && <span className={cn("text-right", change.tone)}>{change.label}</span>}
      {o.before && change && <span className="col-span-2 t-caption">Last call: {o.before}</span>}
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

