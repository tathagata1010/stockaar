"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { MENU, PRIMARY, activeHref, activeTop, type NavGroup } from "@/components/nav-items";
import { useDismiss } from "@/lib/hooks/useDismiss";

export function NavLinks() {
  const pathname = usePathname();
  const active = activeHref(pathname);
  const top = activeTop(active);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => { setOpen(false); }, [pathname]);
  useDismiss(ref, open, close);

  const item = (on: boolean) =>
    cn(
      "relative flex h-14 items-center gap-1 px-3 text-sm",
      on ? "font-medium text-fg after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-mark" : "text-text-mid hover:text-fg",
    );

  return (
    <nav aria-label="Main" className="hidden items-center lg:flex">
      {PRIMARY.map((l) => (
        <Link key={l.href} href={l.href} aria-current={active === l.href ? "page" : undefined} className={item(top === l.href)}>
          {l.label}
        </Link>
      ))}
      <div ref={ref} className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={item(!!top && !PRIMARY.some((i) => i.href === top))}
        >
          All tools <ChevronDown className={cn("h-3.5 w-3.5", open && "rotate-180")} />
        </button>
        {open && (
          <div className="fixed inset-x-0 top-14 z-50 mx-auto max-h-[calc(100vh-4.5rem)] max-w-[1280px] overflow-y-auto px-4">
            <div className="card grid grid-cols-4 gap-x-4 gap-y-5 p-4 shadow-e4">
              {MENU.map((g) => <MenuColumn key={g.id} group={g} active={active} />)}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}

function MenuColumn({ group: { title, tint, items }, active }: { group: NavGroup; active: string | null }) {
  return (
    <div style={{ ["--tint" as string]: `var(${tint})` }}>
      <h2 className="px-2 pb-1 t-label">{title}</h2>
      <ul>
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={active === i.href ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-bg-2", active === i.href && "bg-bg-2")}
            >
              {i.icon && <span aria-hidden className="icon-tile !h-8 !w-8 !rounded-lg"><i.icon className="h-4 w-4" /></span>}
              <span className="min-w-0">
                <span className="block text-sm font-medium">{i.label}</span>
                <span className="block truncate t-caption">{i.desc}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
