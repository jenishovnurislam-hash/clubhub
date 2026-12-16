"use client";

import { useEffect } from "react";

export default function SpaceBackground() {
  useEffect(() => {
    const root = document.documentElement;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame: number | null = null;

    function update() {
      frame = null;
      const scroll = Math.max(window.scrollY, 0);
      root.style.setProperty("--space-scroll", (scroll / (scroll + 240)).toFixed(4));
    }

    function onScroll() {
      if (frame === null) frame = window.requestAnimationFrame(update);
    }

    function stop() {
      window.removeEventListener("scroll", onScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      root.style.removeProperty("--space-scroll");
    }

    function syncMotion() {
      if (motion.matches) {
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      } else {
        stop();
      }
    }

    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      motion.removeEventListener("change", syncMotion);
      stop();
    };
  }, []);

  return (
    <div className="space-background" aria-hidden="true">
      <div className="space-nebula" />
      <div className="space-stars" />
    </div>
  );
}
