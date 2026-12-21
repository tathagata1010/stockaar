"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DISCOVER, PRIMARY, TOOLS, activeHref, type NavItem } from "@/components/nav-items";
import { ThemeToggle } from "@/components/ThemeToggle";
import { signOut } from "@/app/auth/actions";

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

  const active = activeHref(pathname);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[85] overflow-y-auto bg-bg lg:hidden">
      <div className="sticky top-0 flex h-14 items-center justify-between border-b border-border bg-bg px-4">
        <span className="font-semibold">Menu</span>
        <span className="flex items-center gap-1">
          <ThemeToggle />
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close menu" className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-bg-2">
            <X className="h-5 w-5" />
          </button>
        </span>
      </div>
      <div className="space-y-6 p-4 pb-10">
        <Group label="Main" items={PRIMARY} active={active} />
        <Group label="Markets" items={DISCOVER} active={active} />
        <Group label="Tools" items={TOOLS} active={active} />
        {email ? (
          <div className="border-t border-border pt-4">
            <p className="truncate text-sm">{email}</p>
            <div className="mt-3 flex gap-2">
              <Link href="/account" className="btn-ghost flex-1">Account</Link>
              <form action={signOut} className="flex-1">
                <button type="submit" className="btn-ghost w-full">Sign out</button>
              </form>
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

function Group({ label, items, active }: { label: string; items: NavItem[]; active: string | null }) {
  return (
    <section>
      <h2 className="t-label">{label}</h2>
      <ul className="mt-1 grid grid-cols-2 gap-x-4">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={active === i.href ? "page" : undefined}
              className={cn("flex min-h-11 items-center border-b border-hairline text-sm", active === i.href && "font-semibold")}
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
