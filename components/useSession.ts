"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Who is signed in, read in the browser. Pages no longer ask the server for the session,
// so the same page can be cached once and served to everyone from the CDN; the few
// things that differ per person (the account menu, the watchlist button, the AI
// summary) fill themselves in here.

type State = { email: string | null; ready: boolean };
let shared: Promise<string | null> | null = null;

function sessionEmail(): Promise<string | null> {
  shared ??= createClient().auth.getSession().then(({ data }) => data.session?.user?.email ?? null).catch(() => null);
  return shared;
}

export function useSession(): State {
  const [state, setState] = useState<State>({ email: null, ready: false });
  useEffect(() => {
    let live = true;
    sessionEmail().then((email) => live && setState({ email, ready: true }));
    const { data } = createClient().auth.onAuthStateChange((_event, session) => {
      shared = Promise.resolve(session?.user?.email ?? null);
      if (live) setState({ email: session?.user?.email ?? null, ready: true });
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);
  return state;
}

const onList = new Map<string, Promise<boolean>>();

/** Whether this stock is on the signed-in person's watchlist. False for visitors. */
export function useOnWatchlist(symbol: string, known?: boolean): boolean {
  const { email } = useSession();
  const [added, setAdded] = useState(known ?? false);
  useEffect(() => {
    if (known !== undefined || !email) return;
    let live = true;
    const key = `${email}:${symbol}`;
    if (!onList.has(key)) {
      onList.set(key, Promise.resolve(
        createClient().from("watchlist_items").select("id").eq("symbol", symbol).maybeSingle(),
      ).then(({ data }) => !!data, () => false));
    }
    onList.get(key)!.then((v) => live && setAdded(v));
    return () => { live = false; };
  }, [email, symbol, known]);
  return added;
}
