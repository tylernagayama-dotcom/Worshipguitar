import { useCallback, useEffect, useSyncExternalStore } from "react";

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const media = matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

export const useCompact = () => useMediaQuery("(max-width: 860px)");
export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

/**
 * Space plays and pauses, except on a button reached with the keyboard: there
 * Space must press that button. After a mouse click it goes back to playing.
 */
export function useSpaceBar(playPause: () => void) {
  useEffect(() => {
    let pointer = true;
    let handled = false;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Tab") pointer = false;
      if (e.key !== " " || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!pointer && e.target instanceof Element && e.target.closest("button")) return;
      e.preventDefault();
      handled = true;
      if (!e.repeat) playPause();
    };
    // Browsers press a focused button when Space is released, so stop that too.
    const up = (e: KeyboardEvent) => {
      if (e.key === " " && handled) e.preventDefault();
      handled = false;
    };
    const press = () => (pointer = true);
    addEventListener("keydown", down, true);
    addEventListener("keyup", up, true);
    addEventListener("pointerdown", press, true);
    return () => {
      removeEventListener("keydown", down, true);
      removeEventListener("keyup", up, true);
      removeEventListener("pointerdown", press, true);
    };
  }, [playPause]);
}
