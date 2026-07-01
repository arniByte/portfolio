/**
 * ────────────────────────────────────────────────────────────
 *  SITE CONTENT — single source of truth.
 *  Swap placeholder content here when real works/bio arrive.
 * ────────────────────────────────────────────────────────────
 */

export type Work = {
  index: string;
  title: string;
  category: string;
  year: string;
  /** seed drives the procedural dither artwork for this work */
  seed: number;
  /** hue (0–360) tints the procedural artwork */
  hue: number;
};

export const site = {
  name: "ARNI",
  nameJp: "アルニ",
  domain: "arni.studio",
  role: "Visual Designer",
  roleSecond: "& Creative Developer",
  tagline: "Designing interfaces, identities and interactive systems with intent.",
  location: "Worldwide / Remote",
  timezoneLabel: "GMT",
  email: "hello@arni.studio",
  availability: "Open for projects",
  availabilityJp: "受付中",
  scrollJp: "スクロール",
  worksJp: "選抜作品",
  aboutJp: "私について",
  contactJp: "連絡先",

  socials: [
    { label: "GitHub", href: "https://github.com/arniByte" },
    { label: "Instagram", href: "#" },
    { label: "X / Twitter", href: "#" },
    { label: "LinkedIn", href: "#" },
  ],

  works: [
    {
      index: "01",
      title: "SIGNAL FIELD",
      category: "Interactive / WebGL",
      year: "2026",
      seed: 7,
      hue: 16,
    },
    {
      index: "02",
      title: "MONO ARCHIVE",
      category: "Identity / Editorial",
      year: "2025",
      seed: 23,
      hue: 210,
    },
    {
      index: "03",
      title: "HALFTONE OS",
      category: "UI / Product Design",
      year: "2025",
      seed: 41,
      hue: 96,
    },
    {
      index: "04",
      title: "PAPER GHOST",
      category: "Web Experience",
      year: "2024",
      seed: 58,
      hue: 336,
    },
  ] as Work[],

  services: [
    { index: "01", title: "Art Direction", detail: "Concept, visual language, systems" },
    { index: "02", title: "Interface Design", detail: "Product UI, design systems, prototypes" },
    { index: "03", title: "Creative Development", detail: "WebGL, motion, interactive builds" },
    { index: "04", title: "Brand & Identity", detail: "Marks, typography, guidelines" },
  ],

  bio: [
    "Independent designer and developer working at the edge of design and code.",
    "I build expressive, precise digital experiences — from brand systems to interactive websites — for studios, startups and artists.",
  ],

  marquee: [
    "ART DIRECTION",
    "INTERFACE DESIGN",
    "CREATIVE DEVELOPMENT",
    "TYPOGRAPHY",
    "MOTION",
    "WEBGL",
    "IDENTITY",
  ],

  founded: "2021",
  projectsShipped: "40+",
};

export type Site = typeof site;
