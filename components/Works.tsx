"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { clamp, isTouch, lerp, prefersReducedMotion } from "@/lib/anim";
import { site } from "@/lib/site.config";
import styles from "./Works.module.css";

/* ────────────────────────────────────────────────────────────
   PROCEDURAL DITHER ARTWORK
   Deterministic per {seed, hue}. Composed at low resolution,
   Bayer-dithered to 3 tones, upscaled with hard pixels.
   (Raw rgb values below are canvas ART, not design tokens.)
   ──────────────────────────────────────────────────────────── */

const ART_W = 120;
const ART_H = 150;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** tiny deterministic PRNG */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function paintDither(ctx: CanvasRenderingContext2D, seed: number, hue: number): void {
  const rnd = mulberry32((seed * 0x9e3779b9) >>> 0);

  /** value-noise lattice sampler, bilinear + smoothstep */
  const lattice = (gw: number, gh: number) => {
    const g: number[] = [];
    for (let i = 0; i < (gw + 1) * (gh + 1); i++) g.push(rnd());
    const at = (x: number, y: number) =>
      g[Math.min(y, gh) * (gw + 1) + Math.min(x, gw)];
    return (u: number, v: number) => {
      const x = u * gw;
      const y = v * gh;
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const tx = smooth(x - x0);
      const ty = smooth(y - y0);
      const top = lerp(at(x0, y0), at(x0 + 1, y0), tx);
      const bot = lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx);
      return lerp(top, bot, ty);
    };
  };

  // two octaves of blobs, scale varies per seed
  const n1 = lattice(3 + Math.floor(rnd() * 3), 4 + Math.floor(rnd() * 3));
  const n2 = lattice(8, 10);

  // geometric shapes placed by the PRNG
  const circle = {
    cx: 0.22 + rnd() * 0.56,
    cy: 0.18 + rnd() * 0.54,
    r: 0.2 + rnd() * 0.22,
  };
  const barVertical = rnd() > 0.5;
  const barPos = 0.15 + rnd() * 0.6;
  const barHalf = (0.07 + rnd() * 0.11) / 2;
  const barBoost = rnd() > 0.5 ? 0.32 : -0.32;

  const mid = hslToRgb(hue, 0.45, 0.55);
  const tones: [number, number, number][] = [
    [17, 17, 16], // near-black
    mid, // hue-tinted mid
    [232, 230, 223], // ink
  ];

  const img = ctx.createImageData(ART_W, ART_H);
  const data = img.data;

  for (let y = 0; y < ART_H; y++) {
    for (let x = 0; x < ART_W; x++) {
      const u = x / ART_W;
      const v = y / ART_H;

      // layered value-noise blobs
      let L = n1(u, v) * 0.6 + n2(u, v) * 0.4;

      // circle — radial highlight with a hot core
      const dx = u - circle.cx;
      const dy = (v - circle.cy) * (ART_H / ART_W);
      const d = Math.hypot(dx, dy);
      if (d < circle.r) L += 0.6 * Math.pow(1 - d / circle.r, 1.4);
      if (d < circle.r * 0.38) L = Math.max(L, 0.93);

      // bar — hard-edged stripe
      const bp = barVertical ? u : v;
      if (Math.abs(bp - barPos) < barHalf) L += barBoost;

      // quiet vertical ramp for depth
      L += (0.5 - v) * 0.12;

      // bias dark, then S-curve to compress the mid band
      L = smooth(Math.pow(clamp(L, 0, 1), 2.1));

      // 4×4 ordered Bayer dither → 3 tones
      const t = (BAYER[y & 3][x & 3] + 0.5) / 16 - 0.5;
      const level = clamp(Math.round(L * 2 + t), 0, 2);
      const c = tones[level];
      const o = (y * ART_W + x) * 4;
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = 255;
    }
  }

  ctx.imageSmoothingEnabled = false;
  ctx.putImageData(img, 0, 0);
}

/** static dithered artwork — drawn once, upscaled via CSS pixelation */
function DitherThumb({ seed, hue }: { seed: number; hue: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    paintDither(ctx, seed, hue);
  }, [seed, hue]);

  return (
    <canvas
      ref={ref}
      className={styles.art}
      width={ART_W}
      height={ART_H}
      aria-hidden="true"
    />
  );
}

/* ────────────────────────────────────────────────────────────
   WORKS — selected works index
   ──────────────────────────────────────────────────────────── */

const PREVIEW_W = 300;
const PREVIEW_H = 380;

export default function Works() {
  const works = site.works;
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const [active, setActive] = useState<number | null>(null);
  const [finePointer, setFinePointer] = useState(false);

  // keep the last hovered artwork mounted so the preview fades out gracefully
  const lastActiveRef = useRef(0);
  if (active !== null) lastActiveRef.current = active;
  const previewIdx = active ?? lastActiveRef.current;

  useEffect(() => {
    setFinePointer(!isTouch() && !prefersReducedMotion());
  }, []);

  /* ── floating preview: lerp-follow + scale/clip in-out ── */
  useEffect(() => {
    if (!finePointer) return;
    const list = listRef.current;
    const preview = previewRef.current;
    if (!list || !preview) return;

    const pos = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let tickerOn = false;

    gsap.set(preview, { scale: 0.94 });
    const setX = gsap.quickSetter(preview, "x", "px") as (v: number) => void;
    const setY = gsap.quickSetter(preview, "y", "px") as (v: number) => void;

    // gsap.ticker is rAF-driven → automatically paused when the tab is
    // hidden; we additionally only run it while the list is hovered.
    const tick = () => {
      pos.x = lerp(pos.x, target.x, 0.12);
      pos.y = lerp(pos.y, target.y, 0.12);
      setX(pos.x);
      setY(pos.y);
    };
    const startTicker = () => {
      if (tickerOn) return;
      tickerOn = true;
      gsap.ticker.add(tick);
    };
    const stopTicker = () => {
      if (!tickerOn) return;
      tickerOn = false;
      gsap.ticker.remove(tick);
    };

    const toTarget = (e: PointerEvent) => {
      target.x = clamp(e.clientX + 28, 16, window.innerWidth - PREVIEW_W - 16);
      target.y = clamp(e.clientY - PREVIEW_H * 0.5, 16, window.innerHeight - PREVIEW_H - 16);
    };

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      if (window.innerWidth <= 1024) return;
      toTarget(e);
      pos.x = target.x;
      pos.y = target.y;
      setX(pos.x);
      setY(pos.y);
      startTicker();
      gsap.killTweensOf(preview);
      gsap.to(preview, {
        autoAlpha: 1,
        scale: 1,
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 0.5,
        ease: "power3.out",
      });
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      toTarget(e);
    };

    const onLeave = () => {
      gsap.killTweensOf(preview);
      gsap.to(preview, {
        autoAlpha: 0,
        scale: 0.94,
        clipPath: "inset(14% 10% 14% 10%)",
        duration: 0.32,
        ease: "power2.in",
        onComplete: stopTicker,
      });
    };

    list.addEventListener("pointerenter", onEnter);
    list.addEventListener("pointermove", onMove);
    list.addEventListener("pointerleave", onLeave);

    return () => {
      list.removeEventListener("pointerenter", onEnter);
      list.removeEventListener("pointermove", onMove);
      list.removeEventListener("pointerleave", onLeave);
      stopTicker();
      gsap.killTweensOf(preview);
    };
  }, [finePointer]);

  /* ── entrance: rows rise + fade, once ── */
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      const head = sectionRef.current?.querySelector("[data-works-head]");
      if (head) {
        gsap.fromTo(
          head,
          { y: 24, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: head, start: "top 88%", once: true },
          },
        );
      }

      gsap.utils.toArray<HTMLElement>("[data-work-row]").forEach((row, i) => {
        gsap.fromTo(
          row,
          { y: 40, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.9,
            ease: "power3.out",
            delay: (i % works.length) * 0.06,
            scrollTrigger: { trigger: row, start: "top 92%", once: true },
          },
        );
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      id="works"
      ref={sectionRef}
      className={`section ${styles.works}`}
      aria-labelledby="works-heading"
    >
      {/* ── header ── */}
      <header className={styles.head} data-works-head="">
        <div className={styles.headLeft}>
          <h2 id="works-heading" className="label label--bright">
            SELECTED WORKS ®
          </h2>
          <span className={`jp ${styles.headJp}`} aria-hidden="true">
            {site.worksJp}
          </span>
        </div>
        <span className="label">({String(works.length).padStart(2, "0")})</span>
      </header>

      {/* ── the index ── */}
      <div className={styles.listWrap}>
        {/* ghost index behind the list */}
        <div className={styles.ghost} aria-hidden="true">
          {works.map((w, i) => (
            <span
              key={w.index}
              className={`display ${styles.ghostNum} ${active === i ? styles.ghostOn : ""}`}
            >
              {w.index}
            </span>
          ))}
        </div>

        <ul ref={listRef} className={styles.list} onPointerLeave={() => setActive(null)}>
          {works.map((w, i) => (
            <li key={w.index} className={styles.item} data-work-row="">
              <button
                type="button"
                className={styles.row}
                data-cursor="view"
                aria-label={`${w.title} — case study coming soon`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <span className={styles.thumb} aria-hidden="true">
                  <DitherThumb seed={w.seed} hue={w.hue} />
                </span>
                <span className={`label ${styles.index}`}>{w.index}</span>
                <span className={`display ${styles.title}`}>{w.title}</span>
                <span className={styles.meta}>
                  <span className="label label--bright">{w.category}</span>
                  <span className="label">{w.year}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className={styles.foot}>
          <span className="label" aria-hidden="true">
            +
          </span>
          <span className="label">[ FULL CASE STUDIES — COMING SOON ]</span>
        </div>
      </div>

      {/* ── floating preview (fine pointers only) ── */}
      {finePointer && (
        <div ref={previewRef} className={styles.preview} aria-hidden="true">
          {works.map((w, i) => (
            <div
              key={w.index}
              className={`${styles.previewArt} ${previewIdx === i ? styles.previewArtOn : ""}`}
            >
              <DitherThumb seed={w.seed} hue={w.hue} />
            </div>
          ))}
          <span className={`label label--bright ${styles.previewTag}`}>
            {works[previewIdx].index} — {works[previewIdx].year}
          </span>
          <span className={styles.previewSq} />
        </div>
      )}
    </section>
  );
}
