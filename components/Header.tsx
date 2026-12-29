"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, UserRound } from "lucide-react";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";
import { Explore } from "./shell/Explore";
import { YouPanel } from "./shell/YouPanel";
import { onOpenSheet, type SheetAsk } from "./shell/open-sheet";
import { BottomTabs } from "./shell/BottomTabs";
import { PulseChip, useScrollWay, Whereabouts } from "./shell/PhoneHead";
import { StockSearch } from "./StockSearch";
import { AccountMenu } from "./AccountMenu";
import { useSession } from "./useSession";

/** The session is read in the browser, so pages that show this header can be cached. */
export function Header({ email: given }: { email?: string | null }) {
  const session = useSession(), path = usePathname(), router = useRouter();
  const email = given !== undefined ? given : session.email;
  const [sheet, setSheet] = useState<SheetAsk | null>(null);
  const shut = useCallback(() => setSheet(null), []);
  useEffect(() => onOpenSheet(setSheet), []);
  // A link in the sheet closes it by itself. This is for the bar beneath it and for going back.
  useEffect(() => setSheet(null), [path]);
  useScrollWay();

  return (
    <>
      <a href="#page" className="skip">Skip to the page</a>
      <header className="sticky top-0 z-40 border-b border-border bg-bg">
        <div className="relative mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:gap-6">
          {path !== "/" && <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} aria-label="Back" className="app-back -ml-2.5 h-11 w-9 shrink-0 items-center justify-center"><ChevronLeft className="h-6 w-6" /></button>}
          <Whereabouts />
          <PulseChip />
          <button type="button" onClick={() => setSheet({ which: "you" })} aria-haspopup="dialog" aria-expanded={sheet?.which === "you"} aria-label="You: account, text size and colours" className="-mr-2.5 grid h-12 w-12 shrink-0 place-items-center lg:hidden">
            {email ? <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-brand text-sm font-semibold text-brand-fg">{email[0].toUpperCase()}</span> : <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full border border-border-strong"><UserRound className="h-[18px] w-[18px]" /></span>}
          </button>
          <div className="contents sm:block sm:min-w-0 sm:flex-1 lg:max-w-xs">
            <StockSearch compact />
          </div>
          <NavLinks />
          <div className="ml-auto flex shrink-0 items-center gap-1 empty:hidden max-lg:hidden">
            <ThemeToggle />
            {email ? (
              <AccountMenu email={email} />
            ) : (
              <>
                <Link href="/auth/login" className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-text-mid hover:text-fg">
                  Log in
                </Link>
                <Link href="/auth/signup" className="btn-brand whitespace-nowrap">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <BottomTabs onExplore={() => setSheet((s) => (s?.which === "explore" ? null : { which: "explore" }))} exploring={sheet?.which === "explore"} />
      {sheet?.which === "explore" && <Explore job={sheet.job} onClose={shut} />}
      {sheet?.which === "you" && <YouPanel email={email} onClose={shut} />}
    </>
  );
}
