"use client";

import { useCallback, useEffect, useState } from "react";
import type { Games, Web } from "@/lib/links";

const KEY = "stockaar:dots:v1";
export function readGames(): Games { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
export function keepGames(all: Games) { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).sort().slice(-90)))); } catch { /* storage is off */ } }

/** The web, asked for once. Null when it did not come. */
export function useWeb(): { web: Web | null | undefined; again: () => void } {
  const [web, setWeb] = useState<Web | null | undefined>();
  const again = useCallback(() => {
    setWeb(undefined);
    fetch("/api/web").then(async (r) => setWeb(r.ok ? ((await r.json()).data as Web) : null)).catch(() => setWeb(null));
  }, []);
  useEffect(again, [again]);
  return { web, again };
}
/** One short tap in the hand, on phones that can. */
export const buzz = (ms: number | number[] = 8) => { try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };
