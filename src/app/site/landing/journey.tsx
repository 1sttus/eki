"use client";
import { useEffect, useRef, type ReactNode } from "react";

const between = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));
/** Ties the scene to the page's scroll: how far the parcel is loaded, driven and handed over. Without it, or for someone who asked for less motion, the three steps are a plain list. */
export function Journey({ className, children }: { className: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current!, calm = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const draw = () => {
      frame = 0;
      const { top, height } = el.getBoundingClientRect();
      const p = between(-top, 0, height - innerHeight), ride = between(p, 0.24, 0.78);
      el.style.setProperty("--load", String(between(p, 0.05, 0.2)));
      el.style.setProperty("--ride", String(ride * ride * (3 - 2 * ride)));
      el.style.setProperty("--hand", String(between(p, 0.82, 0.95)));
      el.dataset.step = p < 0.27 ? "1" : p < 0.76 ? "2" : "3";
    };
    const ask = () => { frame ||= requestAnimationFrame(draw); };
    const set = () => { if (calm.matches) delete el.dataset.live; else el.dataset.live = ""; draw(); };
    set();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    calm.addEventListener("change", set);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); calm.removeEventListener("change", set); };
  }, []);
  return <section ref={box} aria-labelledby="journey" className={className}>{children}</section>;
}
