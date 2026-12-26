"use client";

import { useEffect, useRef, type ReactNode } from "react";
import "./MagicBento.css";

// Adapted from React Bits Magic Bento. The dashboard supplies actual sections
// as content, so the grid needs no extra buttons, links or focus targets.
export default function MagicBento({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = root.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    let waveTimer = 0;

    function cards() {
      return grid.querySelectorAll<HTMLElement>(":scope > section");
    }

    function clearLight() {
      cancelAnimationFrame(frame);
      frame = 0;
      delete grid.dataset.lit;
    }

    function clearWave() {
      window.clearTimeout(waveTimer);
      delete grid.dataset.wave;
    }

    let x = 0,
      y = 0;
    function paint() {
      frame = 0;
      // Read all bounds before writing. Neighboring rims share one light source.
      const bounds = Array.from(cards(), (card) => ({
        card,
        rect: card.getBoundingClientRect(),
      }));
      for (const { card, rect } of bounds) {
        card.style.setProperty("--mb-x", x - rect.left + "px");
        card.style.setProperty("--mb-y", y - rect.top + "px");
      }
      grid.dataset.lit = "";
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function wave(event: MouseEvent) {
      if (!event.detail || !(event.target as Element).closest("section"))
        return;
      clearWave();
      // Reading layout after clearing the animation also resets rapid clicks.
      const bounds = Array.from(cards(), (card) => ({
        card,
        rect: card.getBoundingClientRect(),
      }));
      for (const { card, rect } of bounds) {
        card.style.setProperty("--mb-wx", event.clientX - rect.left + "px");
        card.style.setProperty("--mb-wy", event.clientY - rect.top + "px");
      }
      grid.dataset.wave = "";
      waveTimer = window.setTimeout(clearWave, 800);
    }

    function stop() {
      clearLight();
      clearWave();
      grid.removeEventListener("pointermove", move);
      grid.removeEventListener("pointerleave", clearLight);
      grid.removeEventListener("click", wave);
      window.removeEventListener("scroll", clearLight);
      window.removeEventListener("resize", clearLight);
    }
    function sync() {
      stop();
      if (!motion.matches) return;
      grid.addEventListener("pointermove", move, { passive: true });
      grid.addEventListener("pointerleave", clearLight);
      grid.addEventListener("click", wave);
      window.addEventListener("scroll", clearLight, { passive: true });
      window.addEventListener("resize", clearLight);
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return (
    <div ref={root} className="s-grid magic-bento">
      {children}
    </div>
  );
}
