"use client";

/**
 * DitherField — the hero's signature background.
 *
 * A raw WebGL1 fullscreen triangle running a domain-warped fbm "ink/smoke"
 * field, quantized through an exact 4x4 Bayer matrix into chunky 1-bit dots.
 * The field is sampled at dither-cell centers so every dot is a clean,
 * printed square. Dot color is ink over a transparent (premultiplied)
 * canvas so the section background shows through. A radial vignette plus a
 * center-left "text safe" fade keep the h1 readable.
 *
 * Contracts honored:
 * - DPR capped at 1.25 (fullscreen canvas)
 * - rAF paused when document.hidden or canvas off-screen (IntersectionObserver)
 * - prefersReducedMotion() → exactly one static frame, no loop
 * - getContext / compile failure → CSS dot-grid fallback class (fallback only)
 */

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, isTouch, lerp, clamp } from "@/lib/anim";
import styles from "./DitherField.module.css";

const DPR_CAP = 1.25;
/** fixed u_time for the reduced-motion static frame — a nice mid-drift state */
const STATIC_TIME = 21.7;
/** wrap elapsed time so float precision never degrades on long sessions */
const TIME_WRAP = 3600;

const VERT = /* glsl */ `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;  /* normalized 0..1, y up, lerped on the JS side */
uniform float u_pixel;  /* dither cell size in physical pixels */

/* Dave Hoskins hash12 — stable on mobile GPUs, no sin() precision drift */
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    v += amp * vnoise(p);
    p = p * 2.03 + vec2(11.7, 5.3);
    amp *= 0.5;
  }
  return v;
}

/* Exact 4x4 Bayer threshold from the recursive 2x2 closed form
   (GLSL ES 1.00 has no array constructors) */
float bayer4(vec2 c) {
  vec2 a = mod(c, 2.0);
  vec2 b = mod(floor(c * 0.5), 2.0);
  float t0 = 2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y;
  float t1 = 2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y;
  return (t0 * 4.0 + t1 + 0.5) / 16.0;
}

void main() {
  /* sample the field at dither-cell centers → crisp printed dots */
  vec2 cell = floor(gl_FragCoord.xy / u_pixel);
  vec2 uv = ((cell + 0.5) * u_pixel) / u_res;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = u_time;

  /* slow diagonal drift */
  vec2 drift = vec2(t * 0.045, -t * 0.03);

  /* mouse influence — gentle, local warp + brighten near the cursor */
  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);
  vec2 toM = p - m;
  float minf = 1.0 - smoothstep(0.0, 0.55, length(toM));

  /* domain warp: fbm of fbm — slow drifting ink */
  vec2 q = vec2(
    fbm(p * 2.4 + drift),
    fbm(p * 2.4 + drift + vec2(4.2, 1.7))
  );
  vec2 w = p * 2.4 + drift * 0.6 + (q - 0.5) * 2.7;
  w -= toM * minf * 0.35;
  vec2 r = vec2(
    fbm(w + vec2(1.3, 9.1) + t * 0.02),
    fbm(w + vec2(8.4, 2.8) - t * 0.015)
  );
  float f = fbm(p * 2.4 + drift + (r - 0.5) * 2.2);

  float lum = smoothstep(0.30, 0.85, f);
  lum += minf * 0.12;

  /* rectangular edge fade */
  float ex = smoothstep(0.0, 0.10, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x));
  float ey = smoothstep(0.0, 0.12, uv.y) * (1.0 - smoothstep(0.86, 1.0, uv.y));

  /* radial vignette, biased right of center where the ink mass lives */
  vec2 dv = (uv - vec2(0.60, 0.52)) * vec2(aspect, 1.0);
  float hd = 0.5 * length(vec2(aspect, 1.0));
  float rad = 1.0 - smoothstep(0.55, 1.2, length(dv) / hd);

  /* text-safe zone — fade dots out center-left where the h1 sits */
  vec2 tv = (uv - vec2(0.30, 0.50)) * vec2(aspect, 1.0);
  tv.x *= 0.8;
  tv.y *= 1.25;
  float safe = smoothstep(0.24, 0.62, length(tv));

  float shade = clamp(lum * ex * ey * rad * safe, 0.0, 1.0);

  /* ordered dithering on chunky cells */
  float on = step(bayer4(cell), shade);

  /* premultiplied ink dot over transparent background */
  float a = on * 0.34;
  gl_FragColor = vec4(vec3(0.91, 0.90, 0.87) * a, a);
}
`;

function buildProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const make = (type: number, src: string): WebGLShader | null => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = make(gl.VERTEX_SHADER, VERT);
  const fs = make(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

type Props = { className?: string };

export default function DitherField({ className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      const opts: WebGLContextAttributes = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      };
      gl = (canvas.getContext("webgl", opts) ||
        canvas.getContext(
          "experimental-webgl",
          opts,
        )) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }
    if (!gl) {
      setFailed(true);
      return;
    }
    const ctx = gl;

    const reduced = prefersReducedMotion();

    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;
    let uPixel: WebGLUniformLocation | null = null;

    const setup = (): boolean => {
      program = buildProgram(ctx);
      if (!program) return false;
      buffer = ctx.createBuffer();
      if (!buffer) return false;
      ctx.bindBuffer(ctx.ARRAY_BUFFER, buffer);
      /* one triangle covering the whole clip space */
      ctx.bufferData(
        ctx.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        ctx.STATIC_DRAW,
      );
      ctx.useProgram(program);
      const loc = ctx.getAttribLocation(program, "a_pos");
      ctx.enableVertexAttribArray(loc);
      ctx.vertexAttribPointer(loc, 2, ctx.FLOAT, false, 0, 0);
      uTime = ctx.getUniformLocation(program, "u_time");
      uRes = ctx.getUniformLocation(program, "u_res");
      uMouse = ctx.getUniformLocation(program, "u_mouse");
      uPixel = ctx.getUniformLocation(program, "u_pixel");
      ctx.disable(ctx.DEPTH_TEST);
      ctx.disable(ctx.BLEND);
      ctx.clearColor(0, 0, 0, 0);
      return true;
    };

    if (!setup()) {
      setFailed(true);
      return;
    }

    const mouse = { x: 0.5, y: 0.5 };
    const target = { x: 0.5, y: 0.5 };
    let elapsed = 0;
    let last = 0;
    let raf = 0;
    let running = false;
    let inView = false;
    let resizeT: number | undefined;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.viewport(0, 0, w, h);
      ctx.uniform2f(uRes, w, h);
      /* chunky printed dots: ~2–3 physical px per dither cell */
      ctx.uniform1f(uPixel, Math.max(2, Math.round(2.2 * dpr)));
    };

    const draw = (time: number) => {
      mouse.x = lerp(mouse.x, target.x, 0.05);
      mouse.y = lerp(mouse.y, target.y, 0.05);
      ctx.uniform1f(uTime, time);
      ctx.uniform2f(uMouse, mouse.x, mouse.y);
      ctx.clear(ctx.COLOR_BUFFER_BIT);
      ctx.drawArrays(ctx.TRIANGLES, 0, 3);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      elapsed += dt;
      if (elapsed > TIME_WRAP) elapsed -= TIME_WRAP;
      draw(elapsed);
    };

    const play = () => {
      if (reduced || running || document.hidden || !inView) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const pause = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
    };

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      target.x = clamp((e.clientX - rect.left) / rect.width, -0.2, 1.2);
      target.y = clamp(1 - (e.clientY - rect.top) / rect.height, -0.2, 1.2);
    };

    const onVis = () => {
      if (document.hidden) pause();
      else play();
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        inView = entry ? entry.isIntersecting : false;
        if (inView) play();
        else pause();
      },
      { rootMargin: "120px 0px" },
    );

    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeT);
      resizeT = window.setTimeout(() => {
        resize();
        /* keep the static / paused frame crisp after a resize */
        if (!running) draw(reduced ? STATIC_TIME : elapsed);
      }, 120);
    });

    const onLost = (e: Event) => {
      e.preventDefault();
      pause();
    };

    const onRestored = () => {
      if (setup()) {
        resize();
        if (reduced) draw(STATIC_TIME);
        else play();
      } else {
        setFailed(true);
      }
    };

    resize();
    if (reduced) {
      /* exactly one frame, fixed time, no loop */
      draw(STATIC_TIME);
    } else {
      /* paint immediately so there is no blank flash before IO fires */
      draw(0);
    }

    io.observe(canvas);
    ro.observe(canvas);
    document.addEventListener("visibilitychange", onVis);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    if (!reduced && !isTouch()) {
      window.addEventListener("pointermove", onPointer, { passive: true });
    }

    return () => {
      pause();
      window.clearTimeout(resizeT);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      window.removeEventListener("pointermove", onPointer);
      /* NOTE: no loseContext() here — StrictMode remounts reuse the canvas,
         and a deliberately-lost context would poison the second mount. */
      if (program) ctx.deleteProgram(program);
      if (buffer) ctx.deleteBuffer(buffer);
    };
  }, []);

  const cls = [styles.canvas, failed ? styles.fallback : null, className]
    .filter(Boolean)
    .join(" ");

  return <canvas ref={canvasRef} className={cls} aria-hidden="true" />;
}
