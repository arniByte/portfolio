# ARNI® — Portfolio

A single-page portfolio built around a **dark brutalist × Japanese minimal** visual
language: huge expanded display type, mono micro-labels, Bayer-dithered generative
art, and choreographed smooth-scroll motion.

![Hero](docs/screens/hero.png)

## Signature elements

- **WebGL dither field** — a domain-warped ink/smoke shader quantized through a
  4×4 Bayer matrix into chunky printed dots, drifting slowly and reacting to the
  cursor (`components/DitherField.tsx`)
- **Pixel-mosaic preloader** — organic 000→100 counter, then the screen dissolves
  in a randomized block grid (`components/Preloader.tsx`)
- **Works index** — outline titles that fill solid on hover, with a floating
  procedurally-dithered preview that follows the cursor (`components/Works.tsx`)
- **Paper band** — the About section inverts to warm paper tones with a
  procedural halftone portrait placeholder (`components/About.tsx`)
- **Variable-font wave** — the contact headline's characters bulge in width and
  weight around the cursor (`components/Footer.tsx`)
- Custom crosshair cursor, film grain, scramble/decode text, Lenis smooth scroll,
  GSAP scroll choreography — all gated behind `prefers-reduced-motion`

| Works (hover) | About | Contact |
| --- | --- | --- |
| ![Works](docs/screens/works-hover.png) | ![About](docs/screens/about.png) | ![Contact](docs/screens/contact.png) |

## Stack

Next.js 15 (App Router, static export) · TypeScript · React 19 · GSAP +
`@gsap/react` · Lenis · raw WebGL — no UI framework, hand-written CSS Modules.

## Editing content

**All copy, works, services, socials and contact details live in one file:**
[`lib/site.config.ts`](lib/site.config.ts). Swap the placeholder name, works
(each has a `seed`/`hue` that drives its generative artwork), bio and email
there — no component changes needed.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export → out/
```

## Deploy

- **Vercel** — import this repo at [vercel.com/new](https://vercel.com/new);
  zero config needed (static export is auto-detected).
- **GitHub Pages** — `.github/workflows/deploy-pages.yml` builds and publishes
  on every push (repo must be public, or on a paid plan for private Pages).
  The `GITHUB_PAGES=true` env adds the `/portfolio` base path.
