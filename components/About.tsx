"use client";

/**
 * About — the inverted "paper" band.
 *
 * The one light editorial moment inside the dark site (sasukeharaguchi
 * warmth). Hard-cut edges — the shock of the inversion IS the design.
 *
 * - Top edge: full-bleed infinite marquee (GSAP xPercent loop, two copies,
 *   paused off-screen and under reduced motion).
 * - Left: procedural halftone "portrait" — an abstract bust composed at
 *   90×110 from stacked primitives + value noise (deterministic mulberry32
 *   PRNG), lit from the upper-left, quantized through a 4×4 Bayer matrix,
 *   scaled up pixelated. Static art: no rAF loop, redraw on resize only.
 * - Right: bio lead with word-rise reveal; services rows + stats strip
 *   stagger in on scroll (once).
 * - All motion gated by prefersReducedMotion(); reduced users get a fully
 *   readable static band (initial states are set via GSAP, not CSS).
 */

import { useEffect, useRef } from "react";
import { site } from "@/lib/site.config";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/anim";
import styles from "./About.module.css";

/* ────────────────────────────────────────────────────────────
   Procedural halftone portrait
   (raw rgb values are allowed inside canvas art code only)
   ──────────────────────────────────────────────────────────── */

const LOW_W = 90;
const LOW_H = 110;
const PORTRAIT_SEED = 137;
const DPR_CAP = 1.5;
const INK = [20, 20, 18] as const;
const PAPER = [236, 233, 225] as const;
/* classic 4×4 Bayer ordered-dither matrix */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** deterministic PRNG — same portrait on every visit */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** compose the low-res bust once; returns an offscreen canvas */
function buildPortrait(): HTMLCanvasElement | null {
  const off = document.createElement("canvas");
  off.width = LOW_W;
  off.height = LOW_H;
  const ctx = off.getContext("2d");
  if (!ctx) return null;

  const rand = mulberry32(PORTRAIT_SEED);

  /* deterministic value-noise lattice */
  const N = 24;
  const lattice = new Float32Array(N * N);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  const lat = (x: number, y: number): number =>
    lattice[(((y % N) + N) % N) * N + (((x % N) + N) % N)];
  const smooth = (v: number): number => v * v * (3 - 2 * v);
  const vnoise = (x: number, y: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = smooth(x - xi);
    const v = smooth(y - yi);
    const a = lat(xi, yi);
    const b = lat(xi + 1, yi);
    const c = lat(xi, yi + 1);
    const d = lat(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x: number, y: number): number =>
    0.55 * vnoise(x, y) +
    0.3 * vnoise(x * 2.13 + 7.31, y * 2.13 + 3.17) +
    0.15 * vnoise(x * 4.7 + 13.7, y * 4.7 + 9.2);

  /* small deterministic jitter so the bust feels drawn, not centered */
  const jx = (rand() - 0.5) * 5;
  const jy = (rand() - 0.5) * 4;
  const tilt = (rand() - 0.5) * 0.3;

  const headCx = 45 + jx;
  const headCy = 36 + jy;
  const headRx = 16 + rand() * 2.5;
  const headRy = 20.5 + rand() * 2.5;

  const neckW = 6.2 + rand() * 1.4;
  const neckTop = headCy + headRy * 0.45;
  const shoulderY = 74 + jy * 0.5;
  const neckBot = shoulderY + 6;

  const shCx = 45 + jx * 0.5;
  const shCy = shoulderY + 47;
  const shRx = 33 + rand() * 4;
  const shRy = 47 + rand() * 3;

  /* soft coverage falloff at silhouette edges → sparse boundary dots */
  const cov = (e: number): number => clamp01((1.07 - e) / 0.15);

  const img = ctx.createImageData(LOW_W, LOW_H);
  const data = img.data;

  for (let y = 0; y < LOW_H; y++) {
    for (let x = 0; x < LOW_W; x++) {
      const n = fbm(x * 0.16, y * 0.16);

      /* paper background: faint texture + corner falloff */
      let b = 0.965 - n * 0.05;
      const vx = (x - LOW_W / 2) / (LOW_W / 2);
      const vy = (y - LOW_H / 2) / (LOW_H / 2);
      b -= clamp01((Math.sqrt(vx * vx + vy * vy) - 0.82) / 0.45) * 0.08;

      /* shoulders — big clipped ellipse, lit from upper-left */
      {
        const ex = (x - shCx) / shRx;
        const ey = (y - shCy) / shRy;
        const e = ex * ex + ey * ey;
        if (y > shoulderY - 1 && e < 1.2) {
          const c = cov(e) * clamp01((y - (shoulderY - 1)) / 2);
          const lum =
            0.2 + 0.42 * clamp01(0.55 - ex * 0.5 - ey * 0.85) + n * 0.18;
          b += (lum - b) * c;
        }
      }

      /* neck — narrow column, left edge catches the light */
      {
        const dx = Math.abs(x - headCx);
        if (dx < neckW + 1.5 && y > neckTop && y < neckBot + 1.5) {
          const c = clamp01((neckW + 1 - dx) / 1.6);
          const lum =
            0.2 + 0.3 * clamp01((headCx - x + neckW) / (neckW * 2)) + n * 0.12;
          b += (lum - b) * c;
        }
      }

      /* head — tilted ellipse with pseudo-3d sphere shading (drawn last,
         wins overlaps). light direction ≈ upper-left */
      {
        const eyh = (y - headCy) / headRy;
        const exh = (x - headCx) / headRx + tilt * eyh;
        const e = exh * exh + eyh * eyh;
        if (e < 1.2) {
          const c = cov(e);
          const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, e)));
          const ndl = Math.max(0, -exh * 0.55 - eyh * 0.62 + nz * 0.56);
          const lum = 0.14 + 0.6 * ndl + n * 0.14;
          b += (lum - b) * c;
        }
      }

      /* 4×4 Bayer ordered dithering → 1-bit ink on paper */
      const t = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const col = b < t ? INK : PAPER;
      const i = (y * LOW_W + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return off;
}

/* ────────────────────────────────────────────────────────────
   Component
   ──────────────────────────────────────────────────────────── */

/* NBSP around the katakana middle dot so the seam never collapses */
const MARQUEE_SEP = " ・ ";
const marqueeText = site.marquee.join(MARQUEE_SEP) + MARQUEE_SEP;

const leadWords = site.bio[0].split(" ");

export default function About() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const marqueeRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const figureRef = useRef<HTMLElement | null>(null);
  const leadRef = useRef<HTMLParagraphElement | null>(null);
  const paraRef = useRef<HTMLParagraphElement | null>(null);
  const servicesRef = useRef<HTMLUListElement | null>(null);
  const statsRef = useRef<HTMLDivElement | null>(null);

  /* portrait: static art — draw once, redraw on resize (debounced) */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const low = buildPortrait();
    if (!low) return;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(low, 0, 0, w, h);
    };

    let resizeT: number | undefined;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeT);
      resizeT = window.setTimeout(draw, 150);
    });

    draw();
    ro.observe(canvas);

    return () => {
      window.clearTimeout(resizeT);
      ro.disconnect();
    };
  }, []);

  /* scroll choreography — everything reverted by useGSAP on unmount */
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      /* marquee loop: two identical copies, -50% == one copy width.
         paused while the strip is off-screen. */
      const track = trackRef.current;
      const strip = marqueeRef.current;
      if (track && strip) {
        const loop = gsap.to(track, {
          xPercent: -50,
          duration: 34,
          ease: "none",
          repeat: -1,
          paused: true,
        });
        ScrollTrigger.create({
          trigger: strip,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => {
            if (self.isActive) loop.play();
            else loop.pause();
          },
        });
      }

      /* lead: word rise (set + to → no flash, no immediateRender traps) */
      if (leadRef.current) {
        gsap.set("[data-word]", { yPercent: 112 });
        gsap.to("[data-word]", {
          yPercent: 0,
          duration: 0.9,
          ease: "power4.out",
          stagger: 0.04,
          scrollTrigger: {
            trigger: leadRef.current,
            start: "top 82%",
            once: true,
          },
        });
      }

      if (paraRef.current) {
        gsap.set(paraRef.current, { autoAlpha: 0, y: 22 });
        gsap.to(paraRef.current, {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          delay: 0.25,
          ease: "power3.out",
          scrollTrigger: {
            trigger: leadRef.current ?? paraRef.current,
            start: "top 82%",
            once: true,
          },
        });
      }

      if (figureRef.current) {
        gsap.set(figureRef.current, { autoAlpha: 0, y: 36 });
        gsap.to(figureRef.current, {
          autoAlpha: 1,
          y: 0,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: figureRef.current,
            start: "top 85%",
            once: true,
          },
        });
      }

      if (servicesRef.current) {
        gsap.set("[data-service]", { autoAlpha: 0, y: 28 });
        gsap.to("[data-service]", {
          autoAlpha: 1,
          y: 0,
          duration: 0.7,
          ease: "power3.out",
          stagger: 0.09,
          scrollTrigger: {
            trigger: servicesRef.current,
            start: "top 85%",
            once: true,
          },
        });
      }

      if (statsRef.current) {
        gsap.set("[data-stat]", { autoAlpha: 0, y: 30 });
        gsap.to("[data-stat]", {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: {
            trigger: statsRef.current,
            start: "top 88%",
            once: true,
          },
        });
      }
    },
    { scope: sectionRef },
  );

  return (
    <section id="about" ref={sectionRef} className={styles.about}>
      <h2 className="sr-only">About</h2>

      {/* top-edge marquee — full bleed, hairline top + bottom */}
      <div className={styles.marquee} ref={marqueeRef}>
        <div className={styles.marqueeTrack} ref={trackRef}>
          <span className={styles.marqueeText}>{marqueeText}</span>
          <span className={styles.marqueeText} aria-hidden="true">
            {marqueeText}
          </span>
        </div>
      </div>

      <div className={styles.inner}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.accentSq} aria-hidden="true" />
            <span className={`${styles.plabel} ${styles.strong}`}>
              About&nbsp;&reg;
            </span>
            <span className={styles.plabel}>( 03 )</span>
          </div>
          <div className={styles.headerRight}>
            <span className={styles.plabel}>
              <span lang="ja" className={styles.jpFont}>
                {site.aboutJp}
              </span>
              {" / Profile"}
            </span>
          </div>
        </header>

        <div className={styles.grid}>
          {/* portrait placeholder */}
          <figure className={styles.portrait} ref={figureRef}>
            <div className={styles.frame}>
              <canvas
                ref={canvasRef}
                className={styles.portraitCanvas}
                role="img"
                aria-label="Portrait placeholder"
              />
              <span
                className={`${styles.cross} ${styles.crossTl}`}
                aria-hidden="true"
              />
              <span
                className={`${styles.cross} ${styles.crossTr}`}
                aria-hidden="true"
              />
              <span
                className={`${styles.cross} ${styles.crossBl}`}
                aria-hidden="true"
              />
              <span
                className={`${styles.cross} ${styles.crossBr}`}
                aria-hidden="true"
              />
            </div>
            <figcaption className={styles.caption}>
              <span className={styles.plabel}>
                {"Portrait — "}
                <span lang="ja" className={styles.jpFont}>
                  近日公開
                </span>
                {" / Coming soon"}
              </span>
            </figcaption>
          </figure>

          {/* bio */}
          <div className={styles.bio}>
            <p className={styles.lead} ref={leadRef}>
              <span className="sr-only">{site.bio[0]}</span>
              <span aria-hidden="true">
                {leadWords.map((word, i) => (
                  <span className={styles.word} key={i}>
                    <span className={styles.wordInner} data-word="">
                      {word}
                    </span>
                  </span>
                ))}
              </span>
            </p>
            <p className={styles.para} ref={paraRef}>
              {site.bio[1]}
            </p>
          </div>
        </div>

        {/* services */}
        <ul className={styles.services} ref={servicesRef} aria-label="Services">
          {site.services.map((s) => (
            <li key={s.index} className={styles.serviceRow} data-service="">
              <span className={`${styles.plabel} ${styles.serviceIndex}`}>
                {s.index}
              </span>
              <h3 className={styles.serviceTitle}>{s.title}</h3>
              <span className={`${styles.plabel} ${styles.serviceDetail}`}>
                {s.detail}
              </span>
            </li>
          ))}
        </ul>

        {/* stats strip */}
        <div className={styles.stats} ref={statsRef}>
          <div className={styles.stat} data-stat="">
            <span className={styles.statNum}>{site.projectsShipped}</span>
            <span className={`${styles.plabel} ${styles.statLabel}`}>
              Projects shipped
            </span>
          </div>
          <div className={styles.stat} data-stat="">
            <span className={styles.statNum}>Est. {site.founded}</span>
            <span className={`${styles.plabel} ${styles.statLabel}`}>
              — Independent
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
