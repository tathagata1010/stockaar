"use client";

import { useEffect, useState } from "react";
import { Burst } from "@/components/anim/Burst";
import { useOnWatchlist } from "@/components/useSession";
import { useRouter } from "next/navigation";

export function AddStockDetailButton({
  symbol, exchange, alreadyAdded,
}: {
  symbol: string;
  exchange: "NSE" | "BSE";
  /** Leave out to check in the browser, so the page itself can be cached. */
  alreadyAdded?: boolean;
}) {
  const onList = useOnWatchlist(symbol, alreadyAdded);
  const [added, setAdded] = useState(alreadyAdded ?? false);
  useEffect(() => { if (onList) setAdded(true); }, [onList]);
  const [busy, setBusy] = useState(false), [now, setNow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function add() {
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, exchange }),
      });
      if (res.status === 401) {
        window.location.href = `/auth/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { setError(body.error ?? `Failed (${res.status})`); return; }
      setAdded(true); setNow(true);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setBusy(false);
    }
  }

  if (added) {
    return (
      <span className="btn-ghost relative">
        {now && <Burst far={84} />}In your watchlist
      </span>
    );
  }
  return (
    <>
      <button
        onClick={add}
        disabled={busy}
        className="btn-brand disabled:opacity-60"
      >
        {busy ? "Adding…" : "Add to watchlist"}
      </button>
      {error && <p className="mt-1 text-center text-xs text-danger">{error}</p>}
    </>
  );
}
