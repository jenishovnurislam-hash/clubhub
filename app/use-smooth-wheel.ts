import { useEffect } from "react";

export function useSmoothWheel(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let target = 0;
    let previous = -Infinity;
    function reset() { previous = -Infinity; }

    function scroll(event: WheelEvent) {
      // Leave small trackpad movements, zoom, and nested controls to the browser.
      if (!event.cancelable || event.defaultPrevented || reduced.matches ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.deltaX ||
          !event.deltaY || (event.deltaMode === 0 && Math.abs(event.deltaY) < 60) ||
          (event.target instanceof Element && event.target.closest("input, textarea, select, [role=dialog], [contenteditable]"))) {
        reset();
        return;
      }
      const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? window.innerHeight : 1;
      const delta = event.deltaY * unit;
      const current = window.scrollY;
      if (event.timeStamp - previous > 250 || (target - current) * delta < 0) target = current;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = Math.max(0, Math.min(max, target + delta));
      previous = event.timeStamp;
      event.preventDefault();
      window.scrollTo({ top: target, behavior: "smooth" });
    }

    window.addEventListener("wheel", scroll, { passive: false });
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      window.removeEventListener("wheel", scroll);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [enabled]);
}
