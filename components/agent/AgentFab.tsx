"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { AgentPanel } from "./AgentPanel";
import { useSession } from "@/components/useSession";
import { useBackCloses } from "@/lib/hooks/useDismiss";
import { PanelContextProvider } from "./PanelContext";

const STORAGE_KEY = "sb:agentFabOpen";

function symbolFromPath(pathname: string): string | undefined {
  const m = pathname.match(/^\/stock\/([^/]+)/);
  return m ? decodeURIComponent(m[1]).toUpperCase() : undefined;
}

/** Shown to signed-in people, and to everyone in development. */
export function AgentFab() {
  const { allowed } = useSession();
  if (!allowed) return null;
  return <AgentFabButton />;
}

function AgentFabButton() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const contextSymbol = symbolFromPath(pathname);
  // The research page is this very panel, so a second button would only lie on top of the first.
  const hidden = pathname.startsWith("/read") || pathname === "/research";

  useEffect(() => {
    if (hidden) return;
    setOpen(sessionStorage.getItem(STORAGE_KEY) === "1");
  }, [hidden]);

  useEffect(() => {
    if (hidden) return;
    sessionStorage.setItem(STORAGE_KEY, open ? "1" : "0");
  }, [open, hidden]);

  useBackCloses(open, useCallback(() => setOpen(false), []));
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (hidden) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close research agent" : "Open research agent"}
        className="btn-brand above-bar fixed right-4 z-30 shadow-e3 lg:right-6"
      >
        {open ? "Close" : <>Ask<span className="hidden sm:inline"> about a stock</span></>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-bg/60 backdrop-blur-sm"
          />
          <aside className="absolute bottom-[var(--keys,0px)] right-0 top-0 flex w-full max-w-2xl flex-col surface-glass shadow-e4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center sm:right-3 sm:top-3 sm:h-8 sm:w-8 justify-center rounded-full border border-hairline bg-surface-1/80 t-muted backdrop-blur transition-colors duration-fast ease-out hover:border-brand/40 hover:bg-surface-1 hover:text-fg"
            >
              <span aria-hidden className="text-base leading-none">×</span>
            </button>
            <div className="flex-1 overflow-hidden">
              <PanelContextProvider>
                <AgentPanel contextSymbol={contextSymbol} />
              </PanelContextProvider>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
