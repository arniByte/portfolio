"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { getLenis, prefersReducedMotion, SITE_LOADED_EVENT } from "@/lib/anim";
import { site } from "@/lib/site.config";
import styles from "./Preloader.module.css";

const COLS = 10;
const ROWS = 6;
const CELLS = COLS * ROWS;
const SEEN_KEY = "seen-loader";
const FAILSAFE_MS = 6000;

/**
 * Cinematic boot screen. A tabular counter runs 000 → 100 with organic
 * pacing, then the overlay — which is really a 10 × 6 grid of blocks —
 * dissolves away as a pixel mosaic, revealing the page beneath.
 *
 * Contract: on finish it starts Lenis, adds "is-loaded" to <html>,
 * dispatches SITE_LOADED_EVENT on window, then removes itself.
 */
export default function Preloader() {
  const [done, setDone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const finish = () => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        getLenis()?.start();
        document.documentElement.classList.add("is-loaded");
        window.dispatchEvent(new Event(SITE_LOADED_EVENT));
        setDone(true);
      };

      // lock the page behind the overlay
      window.scrollTo(0, 0);
      getLenis()?.stop();

      // failsafe — force-finish even if every tween dies
      const failsafe = window.setTimeout(finish, FAILSAFE_MS);
      let reducedTimer = 0;

      let seen = false;
      try {
        seen = sessionStorage.getItem(SEEN_KEY) === "1";
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        // storage unavailable (private mode) — run the full pass
      }

      const counterEl = root.querySelector<HTMLElement>("[data-counter]");
      const barEl = root.querySelector<HTMLElement>("[data-bar]");
      const flickerEl = root.querySelector<HTMLElement>("[data-flicker]");
      const blinkEl = root.querySelector<HTMLElement>("[data-blink]");
      const fadeEls = Array.from(root.querySelectorAll<HTMLElement>("[data-fade]"));
      const blockEls = Array.from(root.querySelectorAll<HTMLElement>("[data-block]"));

      // ── reduced motion: static overlay ~300ms, then instant removal ──
      if (prefersReducedMotion()) {
        if (counterEl) counterEl.textContent = "100";
        if (barEl) barEl.style.transform = "scaleX(1)";
        reducedTimer = window.setTimeout(finish, 300);
        return () => {
          window.clearTimeout(failsafe);
          window.clearTimeout(reducedTimer);
          getLenis()?.start();
        };
      }

      // ── ambient details: terminal flicker + accent square blink ──
      if (flickerEl) {
        gsap
          .timeline({
            repeat: -1,
            repeatDelay: 0.55,
            defaults: { duration: 0.07, ease: "steps(1)" },
          })
          .to(flickerEl, { opacity: 0.3 })
          .to(flickerEl, { opacity: 1 }, "+=0.06")
          .to(flickerEl, { opacity: 0.45 }, "+=0.3")
          .to(flickerEl, { opacity: 1 }, "+=0.08");
      }
      if (blinkEl) {
        gsap.to(blinkEl, {
          opacity: 0.2,
          duration: 0.5,
          ease: "steps(1)",
          repeat: -1,
          yoyo: true,
        });
      }

      // ── the count ──
      const progress = { v: 0 };
      const render = () => {
        if (counterEl) {
          counterEl.textContent = String(Math.round(progress.v)).padStart(3, "0");
        }
        if (barEl) barEl.style.transform = `scaleX(${progress.v / 100})`;
      };

      const tl = gsap.timeline({ onUpdate: render, onComplete: finish });

      if (seen) {
        // repeat visit in the same session — fast pass (~0.4s count)
        tl.to(progress, { v: 74, duration: 0.22, ease: "power3.out" }).to(progress, {
          v: 100,
          duration: 0.14,
          ease: "power2.in",
          delay: 0.04,
        });
      } else {
        // organic pacing: fast start, brief stalls, snap to 100 (~1.75s)
        tl.to(progress, { v: 34, duration: 0.4, ease: "power3.out" })
          .to(progress, { v: 56, duration: 0.34, ease: "power1.inOut", delay: 0.08 })
          .to(progress, { v: 61, duration: 0.22, ease: "none" })
          .to(progress, { v: 87, duration: 0.3, ease: "power2.inOut", delay: 0.12 })
          .to(progress, { v: 100, duration: 0.22, ease: "power4.in", delay: 0.06 });
      }

      // ── the reveal: drop the HUD fast, then dissolve the mosaic ──
      tl.to(
        fadeEls,
        {
          opacity: 0,
          y: -10,
          duration: seen ? 0.14 : 0.2,
          ease: "power2.in",
          stagger: 0.015,
        },
        "+=0.05",
      )
        // let the page show through + accept input while blocks dissolve
        .set(root, { backgroundColor: "transparent", pointerEvents: "none" })
        .to(
          blockEls,
          {
            opacity: 0,
            scale: 0,
            duration: seen ? 0.22 : 0.3,
            ease: "power2.inOut",
            stagger: { each: seen ? 0.006 : 0.018, from: "random" },
          },
          "-=0.06",
        );

      return () => {
        window.clearTimeout(failsafe);
        getLenis()?.start();
      };
    },
    { scope: rootRef },
  );

  if (done) return null;

  return (
    <div ref={rootRef} className={styles.root} aria-hidden="true">
      {/* pixel-mosaic backdrop — 10 × 6 blocks that dissolve on reveal */}
      <div className={styles.blocks}>
        {Array.from({ length: CELLS }, (_, i) => (
          <div key={i} className={styles.block} data-block="" />
        ))}
      </div>

      <span className={`label ${styles.topLeft}`} data-fade="">
        PORTFOLIO — 2026 EDITION
      </span>

      <span className={`label jp ${styles.topRight}`} data-fade="">
        {site.nameJp}
      </span>

      <span className={`label ${styles.center}`} data-fade="">
        +
      </span>

      <span className={styles.bottomRight} data-fade="">
        <span className={`label jp ${styles.flicker}`} data-flicker="">
          ローディング中
        </span>
      </span>

      <div className={styles.bottomLeft} data-fade="">
        <div className={styles.counterRow}>
          <span className={styles.square} data-blink="" />
          <span className={`display ${styles.counter}`} data-counter="">
            000
          </span>
        </div>
        <div className={styles.track}>
          <span className={styles.fill} data-bar="" />
        </div>
        <div className={styles.meta}>
          <span className="label">[ {site.domain} ]</span>
          <span className="label">© 2026</span>
        </div>
      </div>
    </div>
  );
}
