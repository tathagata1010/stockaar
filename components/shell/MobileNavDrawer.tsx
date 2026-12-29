"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Search, Smartphone, X } from "lucide-react";
import { askToInstall, isInstalled } from "@/components/InstallCard";
import { useBackCloses } from "@/lib/hooks/useDismiss";
import { cn } from "@/lib/utils";
import { MENU, PRIMARY, activeHref, type NavGroup } from "@/components/nav-items";
import { openSearch } from "@/components/search-open";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogOutForm } from "@/components/auth/LogOutForm";
import { LOOKS } from "@/components/desk/looks";
import { FEATURES } from "@/lib/journeys";
import { favourites, readUsage } from "@/lib/usage";
import { APP_NAME } from "@/lib/constants";

export function MobileNavDrawer({ email, onClose }: { email: string | null; onClose: () => void }) {
  const pathname = usePathname();
  const initialPath = useRef(pathname);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (pathname !== initialPath.current) onClose();
  }, [pathname, onClose]);

  useBackCloses(true, onClose);

  const active = activeHref(pathname);
  // The menu opens on a tap, so this runs in the browser only.
  const mine: NavGroup = { title: "You use these most", tint: "--mark", items: favourites(readUsage()).slice(0, 4).map((id) => ({ href: FEATURES.find((f) => f.id === id)!.href, label: LOOKS[id].name, icon: LOOKS[id].icon })) };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Menu" className="sheet-in fixed inset-0 z-[85] overflow-y-auto overscroll-contain bg-bg lg:hidden">
      <div className="sticky top-0 z-[1] flex h-14 items-center justify-between border-b border-border bg-bg px-4">
        <span className="font-semibold">Menu</span>
        <span className="flex items-center gap-1">
          <ThemeToggle />
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close menu" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-bg-2">
            <X className="h-5 w-5" />
          </button>
        </span>
      </div>
      <div className="space-y-6 p-4 pb-[calc(2.5rem+var(--safe-b))]">
        <button type="button" onClick={() => { onClose(); openSearch(); }} className="flex h-12 w-full items-center gap-3 rounded-xl border border-border-strong bg-card px-3.5 text-left t-muted">
          <Search aria-hidden className="h-4 w-4 shrink-0" />Search stocks, funds…
        </button>
        {!isInstalled() && (
          <button type="button" onClick={() => { onClose(); askToInstall(); }} className="card-link flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left text-sm">
            <Smartphone aria-hidden className="h-5 w-5 shrink-0 text-mark" /><span><span className="block font-medium">Keep {APP_NAME} on your phone</span><span className="block text-xs t-muted">Opens full screen in one tap</span></span>
          </button>
        )}
        {mine.items.length > 1 && <Group group={mine} active={active} />}
        <Group group={{ title: "Main", tint: "--brand", items: [...PRIMARY, { href: "/news", label: "News" }] }} active={active} />
        {MENU.map((g) => <Group key={g.title} group={g} active={active} />)}
        {email ? (
          <div className="border-t border-border pt-4">
            <p className="truncate text-sm">{email}</p>
            <div className="mt-3 flex gap-2">
              <Link href="/account" className="btn-ghost flex-1">Account</Link>
              <LogOutForm className="flex-1">
                <button type="submit" className="btn-ghost w-full">Log out</button>
              </LogOutForm>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
            <Link href="/auth/login" className="btn-ghost">Log in</Link>
            <Link href="/auth/signup" className="btn-brand">Sign up free</Link>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Group({ group: { title, tint, items }, active }: { group: NavGroup; active: string | null }) {
  return (
    <section style={{ ["--tint" as string]: `var(${tint})` }}>
      <h2 className="t-label">{title}</h2>
      <ul className="mt-1 grid grid-cols-2 gap-x-4">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={active === i.href ? "page" : undefined}
              className={cn("flex min-h-12 items-center gap-2.5 border-b border-hairline text-sm", active === i.href && "font-semibold")}
            >
              {i.icon && <span aria-hidden className="icon-tile !h-8 !w-8 !rounded-lg"><i.icon className="h-4 w-4" /></span>}
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
