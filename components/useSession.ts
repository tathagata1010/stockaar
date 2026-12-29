"use client";

import { useEffect, useState } from "react";

// Who is signed in, asked from the browser. Pages do not ask the server for the session while
// they are made, so the same page can be cached once and served to everyone from the CDN; the
// few things that differ per person (the account menu, the watchlist button, the AI summary)
// fill themselves in here. The session itself is out of reach of scripts: all a page can see is
// a sign that there is one, and without it nothing is asked at all.
const SIGN = /(?:^|; )((?:__Host-)?bd-in=[^;]+|sb-[a-z0-9]+-auth-token(?:\.\d+)?=)/i;
const sign = () => document.cookie.match(SIGN)?.[1] ?? "";

const ask = <T,>(url: string, none: T): Promise<T> => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => (j?.data as T) ?? none, () => none);

/** One answer for the whole page, asked again when the sign changes: a login, a logout or a renewed session. */
let known: { sign: string; email: Promise<string | null> } | null = null;
function whose(): Promise<string | null> {
  const now = sign();
  if (known?.sign !== now) known = { sign: now, email: now ? ask<{ email: string | null }>("/api/me", { email: null }).then((d) => d.email) : Promise.resolve(null) };
  return known.email;
}

/** On a developer's own computer the personal parts show without an account. The server decides for itself (lib/auth/dev.ts). */
const DEV = process.env.NODE_ENV !== "production";

/** `allowed`: whether to show what needs an account. */
export function useSession(): { email: string | null; ready: boolean; allowed: boolean } {
  const [state, setState] = useState<{ email: string | null; ready: boolean }>({ email: null, ready: false });
  useEffect(() => {
    let live = true;
    const look = () => void whose().then((email) => { if (live) setState((s) => (s.ready && s.email === email ? s : { email, ready: true })); });
    look();
    // Logged in or out in another tab meanwhile.
    window.addEventListener("focus", look);
    return () => { live = false; window.removeEventListener("focus", look); };
  }, []);
  return { ...state, allowed: !!state.email || DEV };
}

let list: { email: string; at: number; symbols: Promise<string[]> } | null = null;

/** Whether this stock is on the signed-in person's watchlist. False for visitors. */
export function useOnWatchlist(symbol: string, known?: boolean): boolean {
  const { email } = useSession();
  const [added, setAdded] = useState(known ?? false);
  useEffect(() => {
    if (known !== undefined || !email) return;
    let live = true;
    // Asked once for all the stocks on a page, and again after half a minute in case one was just added.
    if (list?.email !== email || Date.now() - list.at > 30_000) {
      list = { email, at: Date.now(), symbols: ask<{ symbol: string }[]>("/api/watchlist", []).then((all) => all.map((w) => w.symbol)) };
    }
    list.symbols.then((all) => { if (live) setAdded(all.includes(symbol)); });
    return () => { live = false; };
  }, [email, symbol, known]);
  return added;
}
