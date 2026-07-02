"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import {
  onSiteLoaded,
  prefersReducedMotion,
  scramble,
  scrollToId,
  type ScrambleHandle,
} from "@/lib/anim";
import { site } from "@/lib/site.config";
import styles from "./Nav.module.css";

const MENU = [
  { id: "works", label: "WORKS", index: "01" },
  { id: "about", label: "ABOUT", index: "02" },
  { id: "contact", label: "CONTACT", index: "03" },
] as const;

/**
 * Fixed global header (z 900).
 * Transparent over the hero; past ~70vh it picks up a translucent
 * blurred slab + bottom hairline. Entrance slides in on SITE_LOADED_EVENT.
 */
export default function Nav() {
  const rootRef = useRef<HTMLElement>(null);
  const scrambles = useRef<Map<string, ScrambleHandle>>(new Map());
  const [scrolled, setScrolled] = useState(false);

  /* glass slab once we're past ~70vh — kept for reduced-motion users too
     (it's a readability affordance, not motion) */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.7);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* cancel any in-flight text scrambles on unmount */
  useEffect(() => {
    const map = scrambles.current;
    return () => {
      map.forEach((h) => h.cancel());
      map.clear();
    };
  }, []);

  /* entrance — slide down + fade once the preloader reveals the site */
  useGSAP(
    () => {
      const el = rootRef.current;
      if (!el || prefersReducedMotion()) return;
      gsap.set(el, { y: -32, autoAlpha: 0 });
      const off = onSiteLoaded(() => {
        gsap.to(el, {
          y: 0,
          autoAlpha: 1,
          duration: 0.6,
          delay: 0.15,
          ease: "power3.out",
          clearProps: "all",
        });
      });
      return () => off();
    },
    { scope: rootRef },
  );

  const handleEnter =
    (id: string, label: string) =>
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      const text = e.currentTarget.querySelector<HTMLElement>("[data-scramble]");
      if (!text) return;
      scrambles.current.get(id)?.cancel();
      scrambles.current.set(id, scramble(text, label, { duration: 500 }));
    };

  return (
    <header
      ref={rootRef}
      className={`${styles.nav} ${scrolled ? styles.scrolled : ""}`}
    >
      <a
        href="#top"
        className={styles.logo}
        data-cursor="link"
        aria-label={`${site.name} — back to top`}
        onClick={(e) => {
          e.preventDefault();
          scrollToId("top");
        }}
      >
        <span className={styles.mark} aria-hidden="true" />
        <span className={styles.wordmark}>{site.name}®</span>
        <span className={`jp ${styles.jpName}`} aria-hidden="true">
          {site.nameJp}
        </span>
      </a>

      <nav className={styles.menu} aria-label="Primary">
        {MENU.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`label ${styles.link}`}
            data-cursor="link"
            onClick={(e) => {
              e.preventDefault();
              scrollToId(item.id);
            }}
            onMouseEnter={handleEnter(item.id, item.label)}
          >
            <span className={styles.index} aria-hidden="true">
              {item.index}
            </span>
            <span data-scramble>{item.label}</span>
          </a>
        ))}
      </nav>
    </header>
  );
}
