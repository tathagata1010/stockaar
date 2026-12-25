import { cn } from "@/lib/utils";

/** One question or one object on a page: a title, a line that says what it shows, the content, a small note. */
export function Panel({ title, lead, aside, note, id, className, children }: { title?: string; lead?: React.ReactNode; aside?: React.ReactNode; note?: React.ReactNode; id?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("card min-w-0 scroll-mt-4 lg:scroll-mt-16 p-4 sm:p-5", className)}>
      {(title || aside) && (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {title && <h3 className="t-h3">{title}</h3>}
            {lead && <p className="mt-0.5 max-w-3xl text-sm t-mid">{lead}</p>}
          </div>
          {aside}
        </div>
      )}
      <div className={title || aside ? "mt-4" : undefined}>{children}</div>
      {note && <p className="mt-3 max-w-3xl t-caption">{note}</p>}
    </section>
  );
}
