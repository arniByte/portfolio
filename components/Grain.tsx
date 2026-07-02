"use client";

import styles from "./Grain.module.css";

/**
 * Full-viewport film grain (z 950). Pure CSS: an inline SVG feTurbulence
 * tile stepped around with a steps() animation — no canvas, no rAF.
 * The global prefers-reduced-motion rule freezes the animation.
 */
export default function Grain() {
  return <div className={styles.grain} aria-hidden="true" />;
}
