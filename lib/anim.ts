/**
 * Shared animation / interaction helpers.
 * Every component gates its motion through prefersReducedMotion().
 */

import type Lenis from "lenis";

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const isTouch = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia("(pointer: coarse)").matches;

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const getLenis = (): Lenis | undefined =>
  typeof window !== "undefined" ? window.__lenis : undefined;

/** Smooth-scroll to an element id, falling back to native scroll. */
export function scrollToId(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  // stop just above the section so the fixed nav never covers its header
  const navH = 72;
  const lenis = getLenis();
  if (lenis) {
    lenis.scrollTo(target, { offset: id === "top" ? 0 : -navH, duration: 1.4 });
  } else {
    target.scrollIntoView({ behavior: "smooth" });
  }
}

/** glyph pool for decode/scramble effects — latin + katakana + tech marks */
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789アイウエオカキクケコサシスセソ#/<>*+-_";

export type ScrambleHandle = { cancel: () => void };

/**
 * Decode-style text scramble. Animates `el.textContent` toward `finalText`,
 * locking characters in from the left. Returns a cancel handle.
 */
export function scramble(
  el: HTMLElement,
  finalText: string,
  opts: { duration?: number; fps?: number } = {},
): ScrambleHandle {
  if (prefersReducedMotion()) {
    el.textContent = finalText;
    return { cancel: () => {} };
  }

  const duration = opts.duration ?? 700;
  const fps = opts.fps ?? 30;
  const interval = 1000 / fps;
  const start = performance.now();
  let raf = 0;
  let last = 0;

  const tick = (now: number) => {
    const t = clamp((now - start) / duration, 0, 1);
    if (now - last >= interval || t === 1) {
      last = now;
      const lockedCount = Math.floor(t * finalText.length);
      let out = finalText.slice(0, lockedCount);
      for (let i = lockedCount; i < finalText.length; i++) {
        const ch = finalText[i];
        out += ch === " " ? " " : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      el.textContent = out;
    }
    if (t < 1) raf = requestAnimationFrame(tick);
  };

  raf = requestAnimationFrame(tick);
  return {
    cancel: () => {
      cancelAnimationFrame(raf);
      el.textContent = finalText;
    },
  };
}

/** shared event name fired by the Preloader when the site is revealed */
export const SITE_LOADED_EVENT = "site:loaded";

/** true once the preloader has finished (survives component mount order) */
export const isSiteLoaded = (): boolean =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains("is-loaded");

/**
 * Run `cb` once the preloader reveal happens (or immediately if it already did).
 * Returns an unsubscribe function.
 */
export function onSiteLoaded(cb: () => void): () => void {
  if (isSiteLoaded()) {
    cb();
    return () => {};
  }
  const handler = () => cb();
  window.addEventListener(SITE_LOADED_EVENT, handler, { once: true });
  return () => window.removeEventListener(SITE_LOADED_EVENT, handler);
}
