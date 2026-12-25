"use client";

import { useEffect, type RefObject } from "react";

export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: () => void,
  options: { escape?: boolean } = { escape: true },
) {
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onDismiss();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onDismiss();
    }
    document.addEventListener("mousedown", onClick);
    if (options.escape) document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      if (options.escape) document.removeEventListener("keydown", onKey);
    };
  }, [open, ref, onDismiss, options.escape]);
}

type Watcher = { onclose: (() => void) | null; destroy: () => void };
/** On Android the back button closes what is open, and only then leaves the page. Dialogs do this by themselves. */
export function useBackCloses(open: boolean, onClose: () => void) {
  useEffect(() => {
    const Watch = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!open || !Watch || !window.matchMedia("(pointer: coarse)").matches) return;
    const w = new Watch();
    w.onclose = onClose;
    return () => { w.onclose = null; w.destroy(); };
  }, [open, onClose]);
}
