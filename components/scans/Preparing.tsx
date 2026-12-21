"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const TRIES = 40;

/** Shown while the first market snapshot is still being built; reloads itself. */
export function Preparing({ what = "scans" }: { what?: string }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= TRIES) return;
    const id = setTimeout(() => {
      router.refresh();
      setTries((t) => t + 1);
    }, 8000);
    return () => clearTimeout(id);
  }, [tries, router]);

  return (
    <div role="status" className="rounded-lg border border-border bg-bg-2 p-5 text-sm">
      {tries < TRIES ? (
        <>
          <p className="font-medium">Reading a year of prices for every stock</p>
          <p className="mt-1 t-muted">The {what} will appear here by themselves in a few minutes.</p>
        </>
      ) : (
        <>
          <p className="font-medium">The price feed is not responding</p>
          <p className="mt-1 t-muted">Reload the page later to try again.</p>
        </>
      )}
    </div>
  );
}
