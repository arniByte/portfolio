"use client";

/**
 * Footer — the contact finale.
 *
 * - Giant three-line headline (LET'S / WORK / TOGETHER); on fine pointers
 *   each character's variable-font width/weight swells toward the cursor
 *   (wdth 122→150, wght 800→900 within ~140px), lerped per frame on
 *   gsap.ticker. The ticker only runs while the pointer is engaged and is
 *   removed once everything settles back to base. Touch/reduced: static.
 * - Email CTA: hairline block, ink sweep on hover, magnetic drift (≤6px
 *   toward the cursor via gsap.quickTo), scramble() decode on mouseenter.
 * - Lower grid: socials (scramble on hover), location + live GMT clock
 *   (setInterval, cleaned up), back-to-top.
 * - Ghost watermark: huge outline name rising yPercent 30→0, scrubbed as
 *   the footer scrolls into view.
 * - All motion gated by prefersReducedMotion(); reduced users get a fully
 *   readable static footer (initial states set via GSAP in the motion path
 *   only, so nothing is ever hidden without it).
 */

import { useEffect, useRef, useState } from "react";
import { site } from "@/lib/site.config";
import { gsap, useGSAP } from "@/lib/gsap";
import {
  clamp,
  prefersReducedMotion,
  scramble,
  scrollToId,
  type ScrambleHandle,
} from "@/lib/anim";
import styles from "./Footer.module.css";

const HEADLINE_LINES = ["LET'S", "WORK", "TOGETHER"];
const HEADLINE_TEXT = "Let's work together";

/* variable-font wave tuning */
const BASE_WDTH = 122;
const PEAK_WDTH = 150;
const BASE_WGHT = 800;
const PEAK_WGHT = 900;
const WAVE_RADIUS = 140;
const WAVE_EASE = 0.16;

const pad2 = (n: number): string => String(n).padStart(2, "0");

export default function Footer() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const ctaRef = useRef<HTMLAnchorElement | null>(null);
  const ctaTextRef = useRef<HTMLSpanElement | null>(null);
  const socialHandlesRef = useRef<Map<HTMLElement, ScrambleHandle>>(new Map());

  const [time, setTime] = useState("--:--:--");

  /* ── live clock (GMT to match site.timezoneLabel) ─────────── */
  useEffect(() => {
    const update = () => {
      const d = new Date();
      setTime(
        `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`,
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  /* ── variable-font wave on the headline (fine pointers only) ── */
  useEffect(() => {
    const h2 = headlineRef.current;
    if (!h2) return;
    if (prefersReducedMotion()) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const chars = Array.from(h2.querySelectorAll<HTMLElement>("[data-char]"));
    if (chars.length === 0) return;

    const state = chars.map(() => ({ wdth: BASE_WDTH, wght: BASE_WGHT }));
    const targetW = new Float32Array(chars.length);
    const targetG = new Float32Array(chars.length);
    let px = 0;
    let py = 0;
    let inside = false;
    let ticking = false;

    function tick() {
      if (document.hidden) return;

      /* read phase — measure every glyph first, then write */
      for (let i = 0; i < chars.length; i++) {
        let w = BASE_WDTH;
        let g = BASE_WGHT;
        if (inside) {
          const r = chars[i].getBoundingClientRect();
          const d = Math.hypot(
            px - (r.left + r.width / 2),
            py - (r.top + r.height / 2),
          );
          const f = Math.max(0, 1 - d / WAVE_RADIUS);
          if (f > 0) {
            w = BASE_WDTH + (PEAK_WDTH - BASE_WDTH) * f;
            g = BASE_WGHT + (PEAK_WGHT - BASE_WGHT) * f;
          }
        }
        targetW[i] = w;
        targetG[i] = g;
      }

      /* write phase */
      let maxDelta = 0;
      for (let i = 0; i < chars.length; i++) {
        const s = state[i];
        s.wdth += (targetW[i] - s.wdth) * WAVE_EASE;
        s.wght += (targetG[i] - s.wght) * WAVE_EASE;
        maxDelta = Math.max(
          maxDelta,
          Math.abs(s.wdth - BASE_WDTH),
          Math.abs(s.wght - BASE_WGHT),
        );
        chars[i].style.setProperty(
          "font-variation-settings",
          `"wdth" ${s.wdth.toFixed(2)}, "wght" ${s.wght.toFixed(1)}`,
        );
      }

      /* fully settled after leave → release inline styles + ticker */
      if (!inside && maxDelta < 0.06) {
        for (let i = 0; i < chars.length; i++) {
          state[i].wdth = BASE_WDTH;
          state[i].wght = BASE_WGHT;
          chars[i].style.removeProperty("font-variation-settings");
        }
        stop();
      }
    }

    function start() {
      if (!ticking) {
        ticking = true;
        gsap.ticker.add(tick);
      }
    }

    function stop() {
      if (ticking) {
        ticking = false;
        gsap.ticker.remove(tick);
      }
    }

    const onMove = (e: MouseEvent) => {
      px = e.clientX;
      py = e.clientY;
      inside = true;
      start();
    };
    const onLeave = () => {
      inside = false; /* keep ticking until settled, then self-stop */
    };

    h2.addEventListener("mousemove", onMove);
    h2.addEventListener("mouseleave", onLeave);

    return () => {
      h2.removeEventListener("mousemove", onMove);
      h2.removeEventListener("mouseleave", onLeave);
      stop();
      chars.forEach((c) => c.style.removeProperty("font-variation-settings"));
    };
  }, []);

  /* ── email CTA: magnetic drift + scramble on enter ────────── */
  useEffect(() => {
    const a = ctaRef.current;
    if (!a) return;

    const label = ctaTextRef.current;
    const motionOk =
      !prefersReducedMotion() && window.matchMedia("(pointer: fine)").matches;

    let handle: ScrambleHandle | null = null;
    let xTo: ReturnType<typeof gsap.quickTo> | null = null;
    let yTo: ReturnType<typeof gsap.quickTo> | null = null;

    if (motionOk) {
      xTo = gsap.quickTo(a, "x", { duration: 0.5, ease: "power3.out" });
      yTo = gsap.quickTo(a, "y", { duration: 0.5, ease: "power3.out" });
    }

    const onEnter = () => {
      if (!label) return;
      handle?.cancel();
      handle = scramble(label, site.email);
    };
    const onMove = (e: MouseEvent) => {
      if (!xTo || !yTo) return;
      const r = a.getBoundingClientRect();
      const nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
      const ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
      xTo(nx * 6);
      yTo(ny * 6);
    };
    const onLeave = () => {
      xTo?.(0);
      yTo?.(0);
    };

    a.addEventListener("mouseenter", onEnter);
    a.addEventListener("mousemove", onMove);
    a.addEventListener("mouseleave", onLeave);

    return () => {
      a.removeEventListener("mouseenter", onEnter);
      a.removeEventListener("mousemove", onMove);
      a.removeEventListener("mouseleave", onLeave);
      handle?.cancel();
      gsap.killTweensOf(a);
      gsap.set(a, { x: 0, y: 0 });
    };
  }, []);

  /* cancel any in-flight social scrambles on unmount */
  useEffect(() => {
    const handles = socialHandlesRef.current;
    return () => {
      handles.forEach((h) => h.cancel());
      handles.clear();
    };
  }, []);

  const onSocialEnter = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget.querySelector<HTMLElement>("[data-scramble]");
    if (!el) return;
    const finalText = el.dataset.text ?? "";
    socialHandlesRef.current.get(el)?.cancel();
    socialHandlesRef.current.set(el, scramble(el, finalText, { duration: 500 }));
  };

  /* ── scroll choreography (reverted by useGSAP on unmount) ──── */
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      /* ghost watermark rises as the footer scrolls into view */
      if (ghostRef.current) {
        gsap.fromTo(
          ghostRef.current,
          { yPercent: 30 },
          {
            yPercent: 0,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "bottom bottom",
              scrub: true,
            },
          },
        );
      }

      /* headline lines rise out of their clip masks (once) */
      gsap.set("[data-line]", { yPercent: 112 });
      gsap.to("[data-line]", {
        yPercent: 0,
        duration: 1.15,
        ease: "power4.out",
        stagger: 0.12,
        scrollTrigger: {
          trigger: headlineRef.current,
          start: "top 82%",
          once: true,
        },
      });

      /* quiet rise for the supporting blocks */
      gsap.utils.toArray<HTMLElement>("[data-rise]").forEach((el) => {
        gsap.set(el, { autoAlpha: 0, y: 26 });
        gsap.to(el, {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      });
    },
    { scope: sectionRef },
  );

  return (
    <footer id="contact" ref={sectionRef} className={styles.footer}>
      {/* ghost watermark — peeks from the bottom edge, behind everything */}
      <div className={styles.ghost} ref={ghostRef} aria-hidden="true">
        <span className={`display ${styles.ghostText}`}>{site.name}©</span>
      </div>

      <div className={styles.inner}>
        {/* header row */}
        <header className={styles.header} data-rise="">
          <div className={styles.headerLeft}>
            <span className="label label--bright">Contact&nbsp;&reg;</span>
            <span className="label">( 04 )</span>
            <span className={`label jp ${styles.jpDim}`} lang="ja">
              {site.contactJp}
            </span>
          </div>
          <div className={styles.headerRight}>
            <span className={styles.dot} aria-hidden="true" />
            <span className="label label--bright">{site.availability}</span>
            <span className={`label jp ${styles.jpDim}`} lang="ja">
              {site.availabilityJp}
            </span>
          </div>
        </header>

        {/* giant headline */}
        <h2 ref={headlineRef} className={`display ${styles.headline}`}>
          <span className="sr-only">{HEADLINE_TEXT}</span>
          <span className={styles.headlineVisual} aria-hidden="true">
            {HEADLINE_LINES.map((line, li) => (
              <span className={styles.lineMask} key={li}>
                <span
                  className={`${styles.line} ${li === 1 ? styles.lineOutline : ""}`}
                  data-line=""
                >
                  {line.split("").map((ch, ci) => (
                    <span className={styles.char} data-char="" key={ci}>
                      {ch}
                    </span>
                  ))}
                  {li === HEADLINE_LINES.length - 1 && (
                    <span className={styles.endSq} />
                  )}
                </span>
              </span>
            ))}
          </span>
        </h2>

        {/* email CTA */}
        <div className={styles.ctaWrap} data-rise="">
          <a
            href={`mailto:${site.email}`}
            className={styles.cta}
            data-cursor="link"
            ref={ctaRef}
          >
            <span className={styles.ctaBg} aria-hidden="true" />
            <span className={styles.ctaRow}>
              <span
                className={`display ${styles.ctaText}`}
                ref={ctaTextRef}
                data-text={site.email}
              >
                {site.email}
              </span>
              <span className={styles.ctaArrow} aria-hidden="true">
                ↗
              </span>
            </span>
          </a>
        </div>

        {/* lower grid */}
        <div className={styles.grid} data-rise="">
          <div className={styles.col}>
            <span className={`label ${styles.colHead}`}>[ Socials ]</span>
            <ul className={styles.socialList}>
              {site.socials.map((s) => {
                const external = s.href.startsWith("http");
                return (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      className={`label ${styles.socialLink}`}
                      data-cursor="link"
                      onMouseEnter={onSocialEnter}
                      {...(external
                        ? { target: "_blank", rel: "noreferrer" }
                        : {})}
                    >
                      <span data-scramble="" data-text={s.label}>
                        {s.label}
                      </span>
                      <span className={styles.socialArrow} aria-hidden="true">
                        ↗
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={styles.col}>
            <span className={`label ${styles.colHead}`}>[ Info ]</span>
            <ul className={styles.metaList}>
              <li className="label">
                <span className={styles.metaKey}>Base&nbsp;—&nbsp;</span>
                <span className="label--bright">{site.location}</span>
              </li>
              <li className="label">
                <span className={styles.metaKey}>Time&nbsp;—&nbsp;</span>
                <span className="label--bright">
                  {time} {site.timezoneLabel}
                </span>
              </li>
              <li className="label">
                <span className={styles.metaKey}>URL&nbsp;—&nbsp;</span>
                <span className="label--bright">{site.domain}</span>
              </li>
            </ul>
          </div>

          <div className={`${styles.col} ${styles.colEnd}`}>
            <span className={`label ${styles.colHead}`}>[ Nav ]</span>
            <button
              type="button"
              className={`label label--bright ${styles.topBtn}`}
              onClick={() => scrollToId("top")}
              data-cursor="link"
            >
              Back to top&nbsp;<span aria-hidden="true">↑</span>
            </button>
          </div>
        </div>

        {/* credits bar */}
        <div className={styles.credits} data-rise="">
          <span className="label">
            © 2026 {site.name} — All rights reserved
          </span>
          <span className={`label ${styles.creditsMid}`}>
            Design + Code: {site.name}
          </span>
          <span className="label">V.1.0 — Mockup</span>
        </div>
      </div>
    </footer>
  );
}
