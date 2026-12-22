"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";
import { MobileNavDrawer } from "./shell/MobileNavDrawer";
import { BottomTabs } from "./shell/BottomTabs";
import { StockSearch } from "./StockSearch";
import { AccountMenu } from "./AccountMenu";
import { Wordmark } from "./Wordmark";
import { useSession } from "./useSession";

/** The session is read in the browser, so pages that show this header can be cached. */
export function Header({ email: given }: { email?: string | null }) {
  const session = useSession();
  const email = given !== undefined ? given : session.email;
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-bg">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:gap-6">
          <Link href="/dashboard" className="shrink-0">
            <Wordmark />
          </Link>
          <div className="min-w-0 flex-1 lg:max-w-xs">
            <StockSearch compact />
          </div>
          <NavLinks />
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <span className="hidden sm:block"><ThemeToggle /></span>
            {email ? (
              <AccountMenu email={email} />
            ) : (
              <>
                <Link href="/auth/login" className="hidden whitespace-nowrap rounded-md px-3 py-2 text-sm text-text-mid hover:text-fg lg:block">
                  Log in
                </Link>
                <Link href="/auth/signup" className="btn-brand !hidden whitespace-nowrap sm:!inline-flex">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <BottomTabs onMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
      {menuOpen && <MobileNavDrawer email={email} onClose={closeMenu} />}
    </>
  );
}
