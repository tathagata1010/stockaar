import { useEffect } from "react";

/**
 * Links to a part of a page ("#outlook") reach parts inside a closed tab. Tab panels carry
 * `data-panel`; this opens the one that holds the target, then brings the target into view.
 */
export function useOpenByHash(open: (panel: string) => void) {
  useEffect(() => {
    let later: ReturnType<typeof setTimeout> | undefined;
    // A part of the page that is still on its way is waited for, up to five seconds, unless the reader does something else.
    const show = (hash: string, move: boolean, tries = 20) => {
      clearTimeout(later);
      const id = decodeURIComponent(hash.replace(/^#/, ""));
      const target = id ? document.getElementById(id) : null;
      if (id && !target && tries > 0) later = setTimeout(() => show(hash, move, tries - 1), 250);
      const panel = target?.closest<HTMLElement>("[data-panel]")?.dataset.panel;
      if (!target || !panel) return;
      open(panel);
      for (let e = target.closest("details"); e; e = e.parentElement?.closest("details") ?? null) e.open = true;
      // After the panel is on screen; a second time once its charts have taken their height.
      if (move) for (const wait of [0, 350]) setTimeout(() => target.scrollIntoView({ block: "start", behavior: "instant" }), wait);
    };
    show(window.location.hash, true);
    // Next.js moves between parts of a page without a hashchange event, so clicks are watched too.
    const stop = () => clearTimeout(later);
    const onClick = (e: MouseEvent) => {
      stop();
      const a = (e.target as Element | null)?.closest?.("a[href*='#']") as HTMLAnchorElement | null;
      if (a && a.pathname === window.location.pathname) show(a.hash, true);
    };
    const onHash = () => show(window.location.hash, true);
    document.addEventListener("click", onClick);
    for (const kind of ["wheel", "touchmove"]) document.addEventListener(kind, stop, { passive: true });
    window.addEventListener("hashchange", onHash);
    return () => { stop(); for (const kind of ["wheel", "touchmove"]) document.removeEventListener(kind, stop); document.removeEventListener("click", onClick); window.removeEventListener("hashchange", onHash); };
  }, [open]);
}
