"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DISCOVER, PRIMARY, TOOLS, activeHref, type NavItem } from "@/components/nav-items";
import { useDismiss } from "@/lib/hooks/useDismiss";

export function NavLinks() {
  const pathname = usePathname();
  const active = activeHref(pathname);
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
        <Link key={l.href} href={l.href} aria-current={active === l.href ? "page" : undefined} className={item(active === l.href)}>
          {l.label}
        </Link>
      ))}
      <div ref={ref} className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={item([...DISCOVER, ...TOOLS].some((i) => i.href === active))}
        >
          More <ChevronDown className={cn("h-3.5 w-3.5", open && "rotate-180")} />
        </button>
        {open && (
          <div className="absolute right-0 top-full z-50 grid max-h-[calc(100vh-5rem)] w-[600px] grid-cols-2 overflow-y-auto gap-x-4 rounded-lg border border-border bg-card p-4 shadow-e4">
            <MenuColumn title="Markets" items={DISCOVER} active={active} />
            <MenuColumn title="Tools" items={TOOLS} active={active} />
          </div>
        )}
      </div>
    </nav>
  );
}

function MenuColumn({ title, items, active }: { title: string; items: NavItem[]; active: string | null }) {
  return (
    <div>
      <div className="px-2 pb-1 t-label">{title}</div>
      <ul>
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={active === i.href ? "page" : undefined}
              className={cn("block rounded-md px-2 py-1.5 hover:bg-bg-2", active === i.href && "bg-bg-2")}
            >
              <span className="block text-sm font-medium">{i.label}</span>
              <span className="block t-caption">{i.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
