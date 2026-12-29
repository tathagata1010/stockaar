"use client";

// What belongs to the person, behind the face at the top of a phone: the account, how the pages
// look, and the few places that are theirs. Everything else is in Explore.
import Link from "next/link";
import { useState } from "react";
import { BellRing, ClipboardCheck, Compass, Lightbulb, Moon, Smartphone, Sun, Tag, type LucideIcon } from "lucide-react";
import { LogOutForm } from "@/components/auth/LogOutForm";
import { askToInstall, isInstalled } from "@/components/InstallCard";
import { BarSheet } from "@/components/shell/BarSheet";
import { APP_NAME } from "@/lib/constants";
import { setText, setTheme, TEXT_SIZES, textNow, themeNow } from "@/lib/look";
import { cn } from "@/lib/utils";

const YOURS: { href: string; label: string; icon: LucideIcon; tint: string }[] = [
  { href: "/alerts", label: "Alerts", icon: BellRing, tint: "--t-clay" },
  { href: "/you", label: "Made for you", icon: Compass, tint: "--t-sun" },
  { href: "/tools/portfolio", label: "Your portfolio", icon: ClipboardCheck, tint: "--t-sea" },
  { href: "/ideas", label: "Suggest an idea", icon: Lightbulb, tint: "--t-plum" },
  { href: "/pricing", label: "Pricing", icon: Tag, tint: "--t-sky" },
];

export function YouPanel({ email, onClose }: { email: string | null; onClose: () => void }) {
  const [theme, showTheme] = useState(themeNow), [text, showText] = useState(textNow), [installed] = useState(isInstalled);
  const row = "card-link flex min-h-[3.25rem] w-full items-center gap-3 rounded-xl px-2 text-left font-medium";
  return (
    <BarSheet title={email ? "Your account" : `You and ${APP_NAME}`} onClose={onClose}>
      <div className="space-y-5 px-4 pb-4">
        {email ? (
          <div>
            <p className="truncate text-sm t-mid">Logged in as {email}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/account" onClick={onClose} className="btn-brand">Account</Link>
              <LogOutForm><button type="submit" className="btn-ghost w-full">Log out</button></LogOutForm>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm leading-relaxed t-mid">Everything here works without an account. With one, your list is on every phone you use, and a price can send you an email.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/auth/login" onClick={onClose} className="btn-ghost">Log in</Link>
              <Link href="/auth/signup" onClick={onClose} className="btn-brand">Sign up free</Link>
            </div>
          </div>
        )}
        <Choice label="Text size" now={text} onPick={(v) => { setText(v); showText(v); }} of={TEXT_SIZES.map((s, i) => ({ id: s.id, label: s.label, art: <span aria-hidden className="font-semibold leading-none" style={{ fontSize: 15 + i * 4 }}>A</span> }))} />
        <Choice label="Colours" now={theme} onPick={(v) => { setTheme(v); showTheme(v); }} of={[{ id: "light", label: "Light", art: <Sun aria-hidden className="h-4 w-4" /> }, { id: "dark", label: "Dark", art: <Moon aria-hidden className="h-4 w-4" /> }]} />
        <ul className="-mx-2 border-t border-hairline pt-2">
          {YOURS.map((y) => (
            <li key={y.href}><Link href={y.href} onClick={onClose} className={row} style={{ ["--tint" as string]: `var(${y.tint})` }}><span aria-hidden className="icon-tile !h-9 !w-9"><y.icon className="h-[18px] w-[18px]" /></span>{y.label}</Link></li>
          ))}
          {!installed && <li><button type="button" onClick={() => { onClose(); askToInstall(); }} className={row} style={{ ["--tint" as string]: "var(--mark)" }}><span aria-hidden className="icon-tile !h-9 !w-9"><Smartphone className="h-[18px] w-[18px]" /></span>Put {APP_NAME} on your home screen</button></li>}
        </ul>
      </div>
    </BarSheet>
  );
}

function Choice<T extends string>({ label, now, of, onPick }: { label: string; now: T; of: { id: T; label: string; art: React.ReactNode }[]; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-2 flex gap-2">
        {of.map((o) => <button key={o.id} type="button" aria-pressed={now === o.id} onClick={() => onPick(o.id)} className={cn("card-link flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border text-sm", now === o.id ? "border-mark font-semibold" : "border-border font-medium t-mid")}><span className="flex h-6 items-center">{o.art}</span>{o.label}</button>)}
      </div>
    </div>
  );
}
