"use client";

import { useEffect, useRef } from "react";
import DitherField from "@/components/DitherField";
import { site } from "@/lib/site.config";
import { gsap, useGSAP } from "@/lib/gsap";
import {
  onSiteLoaded,
  prefersReducedMotion,
  scramble,
  type ScrambleHandle,
} from "@/lib/anim";
import styles from "./Hero.module.css";

/**
 * HERO — the opening viewport.
 * Layers (bottom → top): DitherField canvas · ghosted outline word ·
 * foreground (h1 stack + corner micro-labels + grid crosses).
 *
 * Entrance runs once on SITE_LOADED_EVENT (or immediately if already loaded).
 * All motion is skipped under prefers-reduced-motion.
 */
export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const arrowRef = useRef<HTMLSpanElement>(null);

  /* live clock — HH:MM:SS in the configured timezone label (GMT → UTC) */
  useEffect(() => {
    const el = clockRef.current;
    if (!el) return;
    const fmt = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "UTC",
    });
    const update = () => {
      el.textContent = `${fmt.format(new Date())} ${site.timezoneLabel}`;
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  useGSAP(
    (_context, contextSafe) => {
      const section = sectionRef.current;
      if (!section) return;

      const reduced = prefersReducedMotion();
      const lines = gsap.utils.toArray<HTMLElement>("[data-hero-line]", section);
      const fades = gsap.utils.toArray<HTMLElement>("[data-hero-fade]", section);
      const ghost = section.querySelector<HTMLElement>("[data-hero-ghost]");
      const foreground = section.querySelector<HTMLElement>(
        "[data-hero-foreground]",
      );

      let scrambleHandle: ScrambleHandle | null = null;

      /* Initial hidden state set from JS (not CSS) so the page stays
         readable with JS disabled. Skipped entirely for reduced motion. */
      if (!reduced) {
        gsap.set(lines, { yPercent: 115 });
        gsap.set(fades, { autoAlpha: 0 });
      }

      /* ENTRANCE — once, when the preloader reveals the site */
      const play = () => {
        if (reduced) return;
        const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
        tl.to(lines, {
          yPercent: 0,
          duration: 1.1,
          stagger: 0.09,
          onStart: () => {
            if (nameRef.current) {
              scrambleHandle = scramble(nameRef.current, site.name, {
                duration: 900,
              });
            }
          },
        });
        tl.to(
          fades,
          { autoAlpha: 1, duration: 0.7, ease: "power2.out", stagger: 0.05 },
          0.5,
        );
      };
      const unsubscribe = onSiteLoaded(contextSafe ? contextSafe(play) : play);

      if (!reduced) {
        /* ghost word drifts horizontally as the hero scrolls away */
        if (ghost) {
          gsap.fromTo(
            ghost,
            { xPercent: -8 },
            {
              xPercent: 8,
              ease: "none",
              scrollTrigger: {
                trigger: section,
                start: "top top",
                end: "bottom top",
                scrub: true,
              },
            },
          );
        }

        /* content layer parallax exit */
        if (foreground) {
          gsap.to(foreground, {
            yPercent: -12,
            opacity: 0.25,
            ease: "none",
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          });
        }

        /* scroll cue arrow — quiet yoyo bounce */
        if (arrowRef.current) {
          gsap.to(arrowRef.current, {
            y: 7,
            duration: 0.8,
            ease: "power1.inOut",
            repeat: -1,
            yoyo: true,
          });
        }
      }

      return () => {
        unsubscribe();
        scrambleHandle?.cancel();
      };
    },
    { scope: sectionRef },
  );

  return (
    <section id="top" ref={sectionRef} className={styles.hero}>
      {/* dithered field background */}
      <DitherField className={styles.dither} />

      {/* ghosted outline word, cropped offscreen right/bottom */}
      <div
        className={`display outline-text ${styles.ghost}`}
        data-hero-ghost
        aria-hidden="true"
      >
        {site.name}&reg;{site.name}
      </div>

      <div className={styles.foreground} data-hero-foreground>
        {/* faint grid-intersection crosses */}
        <span className={`${styles.cross} ${styles.crossTl}`} aria-hidden="true" data-hero-fade>+</span>
        <span className={`${styles.cross} ${styles.crossTr}`} aria-hidden="true" data-hero-fade>+</span>
        <span className={`${styles.cross} ${styles.crossBl}`} aria-hidden="true" data-hero-fade>+</span>
        <span className={`${styles.cross} ${styles.crossBr}`} aria-hidden="true" data-hero-fade>+</span>

        {/* top-right — availability */}
        <p className={`${styles.corner} ${styles.cornerTr}`} data-hero-fade>
          <span className={styles.dot} aria-hidden="true" />
          <span className="label label--bright">{site.availability}</span>
          <span className={`label ${styles.sep}`} aria-hidden="true">/</span>
          <span className={`label jp ${styles.jpText}`} lang="ja">
            {site.availabilityJp}
          </span>
        </p>

        {/* bottom-left — location + live clock */}
        <p className={`${styles.corner} ${styles.cornerBl}`} data-hero-fade>
          <span className={`label ${styles.location}`}>{site.location}</span>
          <span
            ref={clockRef}
            className={`label label--bright ${styles.clock}`}
          >
            --:--:-- {site.timezoneLabel}
          </span>
        </p>

        {/* bottom-right — scroll cue */}
        <p className={`${styles.corner} ${styles.cornerBr}`} data-hero-fade>
          <span className="label">Scroll</span>
          <span className={`label jp ${styles.jpText}`} lang="ja">
            {site.scrollJp}
          </span>
          <span ref={arrowRef} className={styles.arrow} aria-hidden="true">
            &darr;
          </span>
        </p>

        {/* right edge — vertical japanese accent */}
        <p
          className={`${styles.corner} ${styles.cornerRight}`}
          data-hero-fade
          aria-hidden="true"
        >
          <span className={`jp jp-vert ${styles.vertText}`} lang="ja">
            {site.nameJp} — デザインとコード
          </span>
        </p>

        {/* the h1 stack — lower third, left aligned */}
        <div className={styles.stack}>
          <p className={`label ${styles.tagline}`} data-hero-fade>
            [&nbsp;{site.tagline}&nbsp;]
          </p>
          <h1 className={styles.title}>
            <span className={`${styles.lineMask} ${styles.sizeName}`}>
              <span className={`display ${styles.line} ${styles.lineName}`} data-hero-line>
                <span ref={nameRef}>{site.name}</span>
                <span className={styles.square} aria-hidden="true" />
              </span>
            </span>
            <span className={`${styles.lineMask} ${styles.sizeRole}`}>
              <span className={`display ${styles.line}`} data-hero-line>
                {site.role}
              </span>
            </span>
            <span className={`${styles.lineMask} ${styles.sizeRole}`}>
              <span
                className={`display outline-text ${styles.line}`}
                data-hero-line
              >
                {site.roleSecond}
              </span>
            </span>
          </h1>
        </div>
      </div>
    </section>
  );
}
