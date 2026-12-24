import { useEffect } from "react";

/**
 * Links to a part of a page ("#outlook") reach parts inside a closed tab. Tab panels carry
 * `data-panel`; this opens the one that holds the target, then brings the target into view.
 */
export function useOpenByHash(open: (panel: string) => void) {
  useEffect(() => {
    const show = (hash: string, move: boolean) => {
      const id = decodeURIComponent(hash.replace(/^#/, ""));
      const target = id ? document.getElementById(id) : null;
      const panel = target?.closest<HTMLElement>("[data-panel]")?.dataset.panel;
      if (!target || !panel) return;
      open(panel);
      // After the panel is on screen; a second time once its charts have taken their height.
      if (move) for (const wait of [0, 350]) setTimeout(() => target.scrollIntoView({ block: "start", behavior: "instant" }), wait);
    };
    show(window.location.hash, true);
    // Next.js moves between parts of a page without a hashchange event, so clicks are watched too.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']") as HTMLAnchorElement | null;
      if (a && a.pathname === window.location.pathname) show(a.hash, true);
    };
    const onHash = () => show(window.location.hash, true);
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHash);
    return () => { document.removeEventListener("click", onClick); window.removeEventListener("hashchange", onHash); };
  }, [open]);
}
