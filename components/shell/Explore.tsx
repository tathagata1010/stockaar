"use client";

// Every tool on a phone, two taps from anywhere. The eight jobs sit by the thumb and the tools of
// the chosen one just above them, each with a line on what it is for. On a company's page it opens
// on what can be done with that company, and the company last looked at can be taken anywhere.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronRight, Star, type LucideIcon } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { MENU, activeHref, jobOf, type JobId } from "@/components/nav-items";
import { BarSheet } from "@/components/shell/BarSheet";
import { JobTile } from "@/components/shell/JobTile";
import { inHand, takesFor } from "@/components/shell/take";
import { StockLogo } from "@/components/StockLogo";
import { FEATURES } from "@/lib/journeys";
import { favourites, readUsage, triedSoFar } from "@/lib/usage";
import { cn } from "@/lib/utils";

type Tab = JobId | "company" | "yours";
type Row = { href: string; label: string; desc: string; icon: LucideIcon; tint: string };
const LAST = "stockaar:explore";
const lastJob = () => { try { return MENU.find((g) => g.id === sessionStorage.getItem(LAST))?.id; } catch { return undefined; } };

export function Explore({ job, onClose }: { job?: JobId; onClose: () => void }) {
  const path = usePathname() ?? "/";
  // Opened by a tap, so all of this runs in the browser only.
  const [company] = useState(() => inHand(path)[0]), [tried] = useState(triedSoFar);
  const [yours] = useState<Row[]>(() => {
    const ids = favourites(readUsage()).slice(0, 6);
    return ids.length < 2 ? [] : ids.map((id) => { const href = FEATURES.find((f) => f.id === id)!.href; return { href, label: LOOKS[id].name, icon: LOOKS[id].icon, tint: LOOKS[id].tint, desc: MENU.flatMap((g) => g.items).find((i) => i.href === href)?.desc ?? "The companies you follow" }; });
  });
  const [tab, setTab] = useState<Tab>(() => job ?? (company && path.startsWith("/stock/") ? "company" : jobOf(path)?.id ?? (yours.length ? "yours" : lastJob() ?? "find")));
  const tabs = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const order: Tab[] = [...(company ? ["company" as const] : []), ...(yours.length ? ["yours" as const] : []), ...MENU.map((g) => g.id)];
  const group = MENU.find((g) => g.id === tab), here = activeHref(path);

  const pick = useCallback((to: Tab) => {
    setTab(to);
    try { sessionStorage.setItem(LAST, to); } catch { /* storage is off */ }
  }, []);
  useEffect(() => { list.current?.parentElement?.scrollTo({ top: 0 }); }, [tab]);

  function onKeyDown(e: KeyboardEvent) {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const to = order[(order.indexOf(tab) + by + order.length) % order.length];
    pick(to);
    tabs.current?.querySelector<HTMLElement>(`[data-tab="${to}"]`)?.focus();
  }
  const props = (id: Tab) => ({ role: "tab", id: `explore-${id}`, "data-tab": id, "aria-selected": tab === id, "aria-controls": "explore-list", tabIndex: tab === id ? 0 : -1, onClick: () => pick(id) });

  const rows: Row[] = tab === "company" && company ? takesFor(company.symbol, path) : tab === "yours" ? yours : group!.items.map((i) => ({ ...i, tint: group!.tint }));
  const title = tab === "company" && company ? company.name : tab === "yours" ? "You use these most" : group!.title;
  const wide = "card-link flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border px-2 text-sm";
  return (
    <BarSheet
      tall
      title={title}
      icon={tab === "company" && company && <StockLogo symbol={company.symbol} size="xs" />}
      onClose={onClose}
      foot={
        <div ref={tabs} role="tablist" aria-label="What do you want to do?" onKeyDown={onKeyDown} className="p-2">
          {(company || yours.length > 0) && (
            <div role="presentation" className="mb-1 flex gap-1.5">
              {company && <button type="button" {...props("company")} className={cn(wide, tab === "company" ? "border-mark font-semibold" : "border-border font-medium t-mid")}><StockLogo symbol={company.symbol} size="xs" /><span className="truncate">With {company.symbol}</span></button>}
              {yours.length > 0 && <button type="button" {...props("yours")} className={cn(wide, tab === "yours" ? "border-mark font-semibold" : "border-border font-medium t-mid")}><Star aria-hidden className="h-4 w-4 shrink-0 text-mark" /><span className="truncate">You use most</span></button>}
            </div>
          )}
          <div role="presentation" className="grid grid-cols-4 gap-1">{MENU.map((g) => <JobTile key={g.id} job={g} on={tab === g.id} {...props(g.id)} />)}</div>
        </div>
      }
    >
      <div ref={list} key={tab} role="tabpanel" id="explore-list" aria-labelledby={`explore-${tab}`} className="sheet-in px-2 pb-2">
        <ul>
          {rows.map((r) => <Tool key={r.href + r.label} row={r} here={here === r.href && tab !== "company"} done={tab !== "company" && FEATURES.some((f) => f.href === r.href && tried.includes(f.id))} onGo={onClose} />)}
        </ul>
      </div>
    </BarSheet>
  );
}

function Tool({ row: { href, label, desc, icon: Icon, tint }, here, done, onGo }: { row: Row; here: boolean; done: boolean; onGo: () => void }) {
  const end = here ? <span aria-hidden className="mr-1 h-2 w-2 shrink-0 rounded-full bg-mark" /> : done ? <Check aria-label="Opened before" className="h-4 w-4 shrink-0 t-muted" /> : <ChevronRight aria-hidden className="h-4 w-4 shrink-0 t-muted" />;
  return (
    <li>
      <Link href={href} prefetch={false} onClick={onGo} aria-current={here ? "page" : undefined} style={{ ["--tint" as string]: `var(${tint})` }} className="card-link flex min-h-[3.75rem] items-center gap-3 rounded-xl px-2 py-1.5">
        <span aria-hidden className="icon-tile"><Icon className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 leading-snug"><span className="block font-medium">{label}</span><span className="block text-sm leading-snug t-mid">{here ? "You are here" : desc}</span></span>
        {end}
      </Link>
    </li>
  );
}
