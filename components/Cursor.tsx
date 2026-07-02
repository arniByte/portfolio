"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { isTouch, lerp, prefersReducedMotion } from "@/lib/anim";
import styles from "./Cursor.module.css";

const INTERACTIVE = 'a[href], button, [data-cursor]';

/**
 * Custom crosshair cursor (z 990).
 * Fine pointers only — never mounts on touch or for reduced-motion users.
 * A fast 6px ink square (difference-blended) plus a slow 28px hairline box
 * trail the pointer via gsap.ticker. Hover states via event delegation.
 */
export default function Cursor() {
  const [enabled, setEnabled] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      window.matchMedia("(pointer: fine)").matches &&
      !prefersReducedMotion() &&
      !isTouch()
    ) {
      setEnabled(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const root = rootRef.current;
    const dot = dotRef.current;
    const box = boxRef.current;
    if (!root || !dot || !box) return;

    document.documentElement.classList.add("has-custom-cursor");

    const setDotX = gsap.quickSetter(dot, "x", "px");
    const setDotY = gsap.quickSetter(dot, "y", "px");
    const setBoxX = gsap.quickSetter(box, "x", "px");
    const setBoxY = gsap.quickSetter(box, "y", "px");

    let tx = 0;
    let ty = 0;
    let dx = 0;
    let dy = 0;
    let bx = 0;
    let by = 0;
    let started = false;

    const tick = () => {
      dx = lerp(dx, tx, 0.9);
      dy = lerp(dy, ty, 0.9);
      bx = lerp(bx, tx, 0.15);
      by = lerp(by, ty, 0.15);
      setDotX(dx);
      setDotY(dy);
      setBoxX(bx);
      setBoxY(by);
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      /* hidden until the first real pointer position arrives */
      if (!started) {
        started = true;
        dx = bx = tx;
        dy = by = ty;
        tick();
        root.classList.add(styles.isVisible);
      }
    };

    let current: Element | null = null;

    const apply = (el: Element | null) => {
      current = el;
      root.classList.toggle(styles.isHover, el !== null);
      root.classList.toggle(
        styles.isView,
        el !== null && el.getAttribute("data-cursor") === "view",
      );
    };

    const onOver = (e: PointerEvent) => {
      const t = e.target;
      const m = t instanceof Element ? t.closest(INTERACTIVE) : null;
      if (m !== current) apply(m);
    };

    const onOut = (e: PointerEvent) => {
      if (!current) return;
      const rel = e.relatedTarget;
      /* still inside the same interactive element — ignore child churn */
      if (rel instanceof Element && rel.closest(INTERACTIVE) === current) return;
      apply(null);
    };

    gsap.ticker.add(tick);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.documentElement.classList.remove("has-custom-cursor");
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div ref={rootRef} className={styles.root} aria-hidden="true">
      <div ref={boxRef} className={styles.boxWrap}>
        <div className={styles.box} />
        <span className={styles.view}>VIEW ↗</span>
      </div>
      <div ref={dotRef} className={styles.dotWrap}>
        <div className={styles.dot} />
      </div>
    </div>
  );
}
