"use client";

// Every tool on a phone, two taps from anywhere. It opens on eight cards, each saying what is in
// it, and a card opens like a folder: its tools come up under it and nothing else goes away.
// Whoever knows what they want can type a word, and the company last looked at can be taken along.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Search, X, type LucideIcon } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { MENU, activeHref, findTools, type JobId, type NavGroup } from "@/components/nav-items";
import { BarSheet } from "@/components/shell/BarSheet";
import { JobDots } from "@/components/shell/JobDots";
import { inHand, takesFor } from "@/components/shell/take";
import { StockLogo } from "@/components/StockLogo";
import { FEATURES } from "@/lib/journeys";
import { favourites, readUsage, triedSoFar } from "@/lib/usage";
import { cn } from "@/lib/utils";

type Folder = JobId | "company";
type Row = { href: string; label: string; desc: string; icon: LucideIcon; tint: string };
const PAIRS = MENU.flatMap((g, i) => (i % 2 ? [] : [[g, MENU[i + 1]]]));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

export function Explore({ job, onClose }: { job?: JobId; onClose: () => void }) {
  const path = usePathname() ?? "/", here = activeHref(path);
  // Opened by a tap, so all of this runs in the browser only.
  const [company] = useState(() => inHand(path)[0]), [tried] = useState(triedSoFar), [most] = useState(() => favourites(readUsage()).slice(0, 4));
  const [open, setOpen] = useState<Folder | null>(job ?? null), [q, setQ] = useState("");
  const body = useRef<HTMLDivElement>(null), from = useRef<{ top: number; height: number } | null>(null);

  function toggle(id: Folder, card: HTMLElement) {
    from.current = { top: card.getBoundingClientRect().top, height: body.current?.querySelector<HTMLElement>(".folder")?.offsetHeight ?? 0 };
    setOpen(open === id ? null : id);
  }
  // The card stays under the thumb while another folder above it shuts, then the cards below make room and the open one moves up.
  useLayoutEffect(() => {
    const box = body.current?.closest<HTMLElement>("[data-scrolls]"), was = from.current, folder = body.current?.querySelector<HTMLElement>(".folder");
    from.current = null;
    if (!box || !body.current) return;
    if (!folder) {
      if (was && !still()) [...body.current.querySelectorAll<HTMLElement>("[data-row]")].filter((r) => r.getBoundingClientRect().top > was.top + 8).forEach((r) => r.animate([{ transform: `translateY(${was.height}px)` }, { transform: "none" }], EASE));
      return;
    }
    const row = folder.parentElement!, edge = box.getBoundingClientRect().top;
    if (was) box.scrollTop += row.getBoundingClientRect().top - was.top;
    const to = box.scrollTop + row.getBoundingClientRect().top - edge - 8;
    if (!was || still()) { box.scrollTop = to; return; }
    const room = folder.offsetHeight;
    folder.animate([{ clipPath: "inset(-8px 0 100% 0)" }, { clipPath: "inset(-8px 0 0 0)" }], EASE);
    for (let next = row.nextElementSibling; next; next = next.nextElementSibling) next.animate([{ transform: `translateY(${-room}px)` }, { transform: "none" }], EASE);
    if (row.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom || row.getBoundingClientRect().top < edge) box.scrollTo({ top: to, behavior: "smooth" });
  }, [open]);

  const done = (href: string) => FEATURES.some((f) => f.href === href && tried.includes(f.id));
  const rowsOf = (g: NavGroup): Row[] => g.items.map((i) => ({ ...i, tint: g.tint }));
  const folder = (id: Folder, label: string, rows: Row[], at: string) => (
    <div id={`in-${id}`} role="group" aria-label={label} className="folder mt-2.5" style={{ ["--at" as string]: at }}>
      <ul className="p-1.5">{rows.map((r, i) => <Tool key={r.href + r.label} at={i} row={r} here={id !== "company" && here === r.href} done={id !== "company" && done(r.href)} onGo={onClose} />)}</ul>
    </div>
  );
  const withCompany = company && (
    <div data-row key="company" className="pt-2.5">
      <button type="button" aria-expanded={open === "company"} aria-controls="in-company" onClick={(e) => toggle("company", e.currentTarget.parentElement!)} className={cn("card-link flex min-h-[3.75rem] w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2 text-left", open === "company" ? "!border-mark" : "border-border")}>
        <StockLogo symbol={company.symbol} size="sm" />
        <span className="min-w-0 flex-1 leading-snug"><span className="block truncate font-semibold">With {company.name}</span><span className="block truncate text-sm t-mid">Its story, its peers, an alert and more</span></span>
        <ChevronDown aria-hidden className={cn("h-5 w-5 shrink-0 t-muted transition-transform duration-200", open === "company" && "rotate-180")} />
      </button>
      {open === "company" && folder("company", `With ${company.name}`, takesFor(company.symbol, path), "2rem")}
    </div>
  );
  const found = findTools(q), onCompany = path.startsWith("/stock/");

  return (
    <BarSheet tall title="What do you want to do?" onClose={onClose}>
      <div ref={body} className="px-3 pb-4">
        <label className="flex h-12 items-center gap-2.5 rounded-full border border-border bg-card-2 pl-4 pr-1 focus-within:border-fg">
          <Search aria-hidden className="h-[18px] w-[18px] shrink-0 t-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" autoComplete="off" aria-label="Find a tool" placeholder="Find a tool: tax, FII, IPO" className="tight h-full min-w-0 flex-1 bg-transparent text-base !outline-none" />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Clear" className="grid h-10 w-10 shrink-0 place-items-center rounded-full t-mid"><X className="h-4 w-4" /></button>}
        </label>
        {q.trim() ? (
          <div aria-live="polite" className="pt-2">
            {found.length ? <ul>{found.slice(0, 12).map(({ tool, job: g }) => <Tool key={tool.href} row={{ ...tool, tint: g.tint }} here={here === tool.href} done={done(tool.href)} onGo={onClose} />)}</ul>
              : <p className="px-2 py-4 text-sm t-mid">No tool goes by that. For a company or a fund, use the round search button below.</p>}
          </div>
        ) : (
          <>
            {most.length > 1 && (
              <div data-row className="pt-3">
                <h3 className="px-1 text-sm t-muted">You use these most</h3>
                <ul className="mt-1 grid grid-cols-4">{most.map((id) => <Quick key={id} href={FEATURES.find((f) => f.id === id)!.href} label={LOOKS[id].name} icon={LOOKS[id].icon} tint={LOOKS[id].tint} onGo={onClose} />)}</ul>
              </div>
            )}
            {onCompany && withCompany}
            {PAIRS.map((pair) => {
              const at = pair.findIndex((g) => g.id === open);
              return (
                <div data-row key={pair[0].id} className="pt-2.5">
                  <div className="grid grid-cols-2 gap-2.5">{pair.map((g) => <Card key={g.id} job={g} on={open === g.id} here={!onCompany && g.items.some((i) => i.href === here)} onTap={(e) => toggle(g.id, e)} />)}</div>
                  {at >= 0 && folder(pair[at].id, pair[at].title, rowsOf(pair[at]), at ? "75%" : "25%")}
                </div>
              );
            })}
            {!onCompany && withCompany}
          </>
        )}
      </div>
    </BarSheet>
  );
}

function Card({ job, on, here, onTap }: { job: NavGroup; on: boolean; here: boolean; onTap: (row: HTMLElement) => void }) {
  return (
    <button type="button" aria-expanded={on} aria-controls={`in-${job.id}`} onClick={(e) => onTap(e.currentTarget.closest<HTMLElement>("[data-row]")!)} style={{ ["--tint" as string]: `var(${job.tint})` }} className={cn("card-link flex min-w-0 flex-col rounded-2xl border bg-card p-3 text-left", on ? "!border-mark" : "border-border")}>
      <span className="flex w-full items-start justify-between gap-2"><JobDots job={job.id} className="h-9 w-14" /><span className="text-sm tabular-nums t-muted">{job.items.length}<span className="sr-only"> tools</span></span></span>
      <span className="mt-2 flex items-center gap-1.5 font-semibold leading-tight">{job.name}{here && <span className="h-2 w-2 rounded-full bg-mark"><span className="sr-only">You are in this one</span></span>}</span>
      <span className="mt-0.5 text-sm leading-snug t-mid">{job.inside}</span>
    </button>
  );
}

const Quick = ({ href, label, icon: Icon, tint, onGo }: { href: string; label: ReactNode; icon: LucideIcon; tint: string; onGo: () => void }) => (
  <li className="min-w-0">
    <Link href={href} prefetch={false} onClick={onGo} style={{ ["--tint" as string]: `var(${tint})` }} className="card-link flex flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 text-center">
      <span aria-hidden className="icon-tile"><Icon className="h-5 w-5" /></span><span className="line-clamp-2 text-xs leading-tight">{label}</span>
    </Link>
  </li>
);

function Tool({ row: { href, label, desc, icon: Icon, tint }, here, done, onGo, at = 0 }: { row: Row; here: boolean; done: boolean; onGo: () => void; at?: number }) {
  const end = here ? <span aria-hidden className="mr-1 h-2 w-2 shrink-0 rounded-full bg-mark" /> : done ? <Check aria-label="Opened before" className="h-4 w-4 shrink-0 t-muted" /> : <ChevronRight aria-hidden className="h-4 w-4 shrink-0 t-muted" />;
  return (
    <li style={{ ["--i" as string]: at }}>
      <Link href={href} prefetch={false} onClick={onGo} aria-current={here ? "page" : undefined} style={{ ["--tint" as string]: `var(${tint})` }} className="card-link flex min-h-[3.5rem] items-center gap-3 rounded-xl px-2 py-1.5">
        <span aria-hidden className="icon-tile"><Icon className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 leading-snug"><span className="block font-medium">{label}</span><span className="block text-sm leading-snug t-mid">{here ? "You are here" : desc}</span></span>
        {end}
      </Link>
    </li>
  );
}
