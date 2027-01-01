'use client';
import { useEffect, useRef } from 'react';
import { cssRgb, onThemeChange } from './themeColor';

// cell size, CSS px; matches the dot grid in site.css. Phones get a finer grid so the field keeps its density.
const CELL = { wide: [16, 22], narrow: [11, 15] } as const;
const NARROW = 640; // px, same breakpoint as site.css
const RADIUS = 200; // how far the pointer reaches, CSS px
const ANCHOR_R = { wide: 170, narrow: 95 } as const; // the steady glow above-right of the name
// the drifting glows: one or two at once, wide and soft
const GLOWS = { wide: [2, 3], narrow: [1, 1] } as const; // how many at once
const GLOW_R = { wide: [140, 300], narrow: [80, 150] } as const; // radius range, CSS px
const GLOW_MS = [7000, 11000]; // lifetime of one glow
const GLOW_SPEED = [6, 18]; // drift, CSS px per second
const DOTS = 20; // halftone steps: a lit cell's dot grows (and brightens) with its energy
// the gradient behind the squares: big soft lights, one per --grad colour, drifting all over the hero on slow loops
const LIGHTS = 6;
const LIGHT_R = [0.32, 0.46]; // radius range, as a share of the hero's longer side
const LIGHT_MS = [33000, 70000]; // one loop, across and up and down
const LIGHT_TOP = 0.8; // how far the lights alone open a square, 0..1; the glows and the pointer open it further
const BLEND = 0.2; // how widely neighbouring colours melt into each other, as a share of the longer side
const MIST = { dark: 0.56, light: 0.46 } as const; // strength of the blurred copy of the gradient laid over the squares
const MIST_SCALE = 3; // the blur: the copy is shrunk this many times below one pixel per cell, then stretched
const QUIET = { wide: [0.66, 0.46, 0.3, 0.38], narrow: [0.5, 0.33, 0.48, 0.17] } as const; // the mark's clearing: centre x, y and reach, as shares of the hero
const LIGHT_IN_MS = 2400; // they fade in on arrival

/**
 * The hero background: a faint grid of dots. Lit dots grow into halftone squares (bigger and
 * brighter with more energy); the pointer's trail fades in about half a second.
 *
 * Colour: the squares are windows onto a gradient. Six big lights in the theme's greens and blues drift
 * slowly behind the grid, melting into each other, and each square opens wider where the light is
 * stronger. A blurred copy of the same gradient lies over the squares like mist, so they stay visible
 * but soft. Both thin out around the </> mark, so it keeps a clean edge.
 *
 * Cheap by design:
 * - the idle dots are a CSS background on the canvas, never drawn by script;
 * - only lit cells are drawn, from a pre-rendered atlas of dot sizes;
 * - the colours are one tiny picture, a pixel per cell, stretched over all the squares in one draw;
 * - the blur is that picture again, shrunk and stretched smoothly: no blur filter.
 *
 * Hints that it's interactive, without any pointer:
 * - a steady glow centred on the end of the name, breathing slowly (smaller on phones);
 * - one or two soft glows drift around the hero on their own, slowly swelling in and fading out,
 *   drawn as halftone: the dots themselves grow towards a glow's centre. Phones get one smaller glow
 *   that keeps clear of the name.
 *
 * Reduced motion: no trail and no drifting glows; the gradient and the steady glow are drawn once, still.
 * Touch: no interaction (a tapped trail would linger); the glows still play. Off screen or tab hidden: nothing runs.
 * No JS: the dot grid still shows, unlit.
 */
export function CharField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const stage = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !stage || !ctx) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ac = new AbortController();
    const on = { signal: ac.signal };

    let dpr = 1;
    let CW: number = CELL.wide[0];
    let CH: number = CELL.wide[1];
    let cols = 0;
    let rows = 0;
    let energy = new Float32Array(0);
    let active: number[] = [];
    let isActive = new Uint8Array(0);
    let opened = new Float32Array(0); // how far each square is open in this frame
    const atlas = document.createElement('canvas');
    const paint = document.createElement('canvas'); // the gradient, one pixel per cell
    const paintCtx = paint.getContext('2d')!;
    const mist = document.createElement('canvas'); // the same, smaller still: the blurred copy
    const mistCtx = mist.getContext('2d')!;
    let pixels = new ImageData(1, 1);
    let colours: number[][] = [];
    const between = ([a, b]: readonly number[]) => a + Math.random() * (b - a);
    const lights = Array.from({ length: LIGHTS }, () => ({
      a: Math.random() * Math.PI * 2, // where on its loop it starts: different on every visit
      b: Math.random() * Math.PI * 2,
      u: (Math.PI * 2) / between(LIGHT_MS),
      v: (Math.PI * 2) / between(LIGHT_MS),
      r: between(LIGHT_R),
    }));
    let drift = 0; // the lights' own clock; it stands still while the hero is off screen
    let lastDrift = 0;
    let px = 0;
    let py = 0;
    let spx = 0;
    let spy = 0;
    let inside = false;
    let raf = 0;
    let last = 0;
    let visible = true;
    let anchor: { x: number; y: number } | null = null;
    type Glow = { x: number; y: number; vx: number; vy: number; r: number; t0: number; life: number; peak: number };
    let glows: Glow[] = [];
    let nextGlow = 0;
    let lastAmbient = 0;

    const buildAtlas = () => {
      atlas.width = DOTS * CW * dpr;
      atlas.height = CH * dpr;
      const a = atlas.getContext('2d')!;
      a.setTransform(dpr, 0, 0, dpr, 0, 0);
      // halftone dots, centred where the idle dot sits (50% across, 55% down), small to large; coloured later
      for (let k = 0; k < DOTS; k++) {
        const side = 1.5 + (Math.min(CW, CH) * 0.66 - 1.5) * (k / (DOTS - 1));
        a.fillRect(k * CW + CW / 2 - side / 2, CH * 0.55 - side / 2, side, side);
      }
    };

    /** The theme's colours for the lights. */
    const readColours = () => {
      colours = lights.map((_, n) => cssRgb(stage, `--grad-${n + 1}`, n % 2 ? [76, 196, 228] : [16, 185, 129]));
    };

    const size = () => {
      const r = stage.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      [CW, CH] = r.width < NARROW ? CELL.narrow : CELL.wide;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      cols = Math.ceil(r.width / CW);
      rows = Math.ceil(r.height / CH);
      energy = new Float32Array(cols * rows);
      isActive = new Uint8Array(cols * rows);
      opened = new Float32Array(cols * rows);
      active = [];
      paint.width = cols;
      paint.height = rows;
      mist.width = Math.ceil(cols / MIST_SCALE);
      mist.height = Math.ceil(rows / MIST_SCALE);
      pixels = paintCtx.createImageData(cols, rows);
      ctx.setTransform(1, 0, 0, 1, 0, 0); // draw in device px, straight from the atlas
      buildAtlas();
      placeAnchor();
    };

    /** The top-right corner of the name's first line (measured on the text itself, not the h1 box). */
    const placeAnchor = () => {
      const name = stage.querySelector('.name');
      if (!name) return void (anchor = null);
      const range = document.createRange();
      range.selectNodeContents(name);
      const line = range.getClientRects()[0];
      if (!line) return void (anchor = null);
      const r = stage.getBoundingClientRect();
      // centred on the end of the first line, near its top, so the glow wraps the name's corner
      anchor = { x: line.right - r.left, y: line.top - r.top + line.height * 0.2 };
    };

    /** Raise the energy of cells within `radius` of (cx, cy), up to `peak` at the centre. */
    const light = (cx: number, cy: number, radius: number, peak = 1) => {
      const x0 = Math.max(0, Math.floor((cx - radius) / CW));
      const x1 = Math.min(cols - 1, Math.floor((cx + radius) / CW));
      const y0 = Math.max(0, Math.floor((cy - radius) / CH));
      const y1 = Math.min(rows - 1, Math.floor((cy + radius) / CH));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x * CW + CW / 2 - cx, y * CH + CH / 2 - cy);
          if (d >= radius) continue;
          const i = y * cols + x;
          const e = peak * Math.pow(1 - d / radius, 1.6);
          if (e > energy[i]) energy[i] = e;
          if (!isActive[i] && energy[i] >= 0.02) {
            isActive[i] = 1;
            active.push(i);
          }
        }
      }
    };

    /** How much of the gradient shows at a point (CSS px): 0 around the </> mark, rising to 1 well clear of it. */
    const clear = (x: number, y: number) => {
      const [mx, my, rx, ry] = cols * CW < NARROW ? QUIET.narrow : QUIET.wide;
      const d = Math.hypot((x / (cols * CW) - mx) / rx, (y / (rows * CH) - my) / ry);
      const k = Math.min(1, Math.max(0, (d - 0.65) / 0.75));
      return k * k * (3 - 2 * k);
    };

    /** Where a phone glow must not sit: the name, padded. */
    const nameBox = () => {
      const el = stage.querySelector('.name');
      if (!el) return null;
      const s = stage.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      return { l: b.left - s.left - 30, t: b.top - s.top - 40, r: b.right - s.left + 30, b: b.bottom - s.top + 30 };
    };

    const spawn = (now: number) => {
      const s = stage.getBoundingClientRect();
      const narrow = s.width < NARROW;
      const [r0, r1] = narrow ? GLOW_R.narrow : GLOW_R.wide;
      // mostly small and medium, now and then a big one
      const r = r0 + (r1 - r0) * Math.pow(Math.random(), 1.8);
      const avoid = narrow ? nameBox() : null;
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 8; tries++) {
        x = Math.random() * s.width;
        y = Math.random() * s.height;
        if (!avoid || x < avoid.l - r * 0.5 || x > avoid.r + r * 0.5 || y < avoid.t - r * 0.5 || y > avoid.b + r * 0.5) break;
      }
      const a = Math.random() * Math.PI * 2;
      const v = (GLOW_SPEED[0] + Math.random() * (GLOW_SPEED[1] - GLOW_SPEED[0])) / 1000;
      glows.push({
        x, y, r,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        t0: now,
        life: GLOW_MS[0] + Math.random() * (GLOW_MS[1] - GLOW_MS[0]),
        peak: 0.4 + Math.random() * 0.2,
      });
    };

    /** The steady glow by the name and the drifting glows. */
    const ambient = (now: number) => {
      if (anchor) light(anchor.x, anchor.y, cols * CW < NARROW ? ANCHOR_R.narrow : ANCHOR_R.wide, reduce ? 0.45 : 0.42 + 0.06 * Math.sin(now / 1600));
      if (reduce) return;
      const dt = lastAmbient ? Math.min(100, now - lastAmbient) : 0;
      lastAmbient = now;
      const [lo, hi] = cols * CW < NARROW ? GLOWS.narrow : GLOWS.wide;
      if (glows.length < lo || (glows.length < hi && now >= nextGlow)) {
        spawn(now);
        nextGlow = now + 3500 + Math.random() * 3500;
      }
      glows = glows.filter((g) => {
        const p = (now - g.t0) / g.life;
        if (p >= 1) return false;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        // swell in, hold, fade out
        const env = p < 0.25 ? Math.sin((p / 0.25) * (Math.PI / 2)) : p > 0.7 ? Math.cos(((p - 0.7) / 0.3) * (Math.PI / 2)) : 1;
        light(g.x, g.y, g.r * (0.85 + 0.15 * env), g.peak * env * (0.3 + 0.7 * clear(g.x, g.y)));
        return true;
      });
    };

    const step = (now = performance.now()) => {
      if (inside) light(spx, spy, RADIUS);
      ambient(now);

      const dt = lastDrift ? Math.min(100, now - lastDrift) : 0;
      lastDrift = now;
      drift += dt;
      const fade = reduce ? 1 : Math.min(1, drift / LIGHT_IN_MS);
      const W = cols * CW;
      const H = rows * CH;
      const long = Math.max(W, H);
      const at = lights.map((l) => ({
        x: W * (0.5 + 0.52 * Math.sin(drift * l.u + l.a)),
        y: H * (0.5 + 0.5 * Math.cos(drift * l.v + l.b)),
        r: l.r * long,
      }));
      const sw = CW * dpr;
      const sh = CH * dpr;
      const px4 = pixels.data;
      const melt = (BLEND * long) ** 2;

      // 1. the squares, as plain shapes: how wide each one opens
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < energy.length; i++) {
        const x = i % cols;
        const y = (i - x) / cols;
        const cx = (x + 0.5) * CW;
        const cy = (y + 0.55) * CH;
        const e = energy[i];
        // colour: every light counts a little everywhere, so hues melt into each other with no seams
        let red = 0;
        let green = 0;
        let blue = 0;
        let sum = 1e-4;
        let dark = 1;
        for (let n = 0; n < at.length; n++) {
          const l = at[n];
          const dx = cx - l.x;
          const dy = cy - l.y;
          const far = dx * dx + dy * dy;
          const w = 1 / (1 + (far / melt) * (far / melt));
          red += colours[n][0] * w;
          green += colours[n][1] * w;
          blue += colours[n][2] * w;
          sum += w;
          const q = 1 - Math.sqrt(far) / l.r;
          if (q > 0) dark *= 1 - q * q * (3 - 2 * q);
        }
        const open = (1 - dark) * LIGHT_TOP * fade * clear(cx, cy) * (1 - e) + e;
        const o = i * 4;
        px4[o] = red / sum;
        px4[o + 1] = green / sum;
        px4[o + 2] = blue / sum;
        px4[o + 3] = 255;
        opened[i] = open;
        if (open < 0.05) continue;
        ctx.globalAlpha = 0.15 + open * 0.77;
        ctx.drawImage(atlas, Math.min(DOTS - 1, Math.floor(open * DOTS)) * sw, 0, sw, sh, x * sw, y * sh, sw, sh);
      }
      // 2. the gradient, poured over the whole grid but kept only where there is a square
      paintCtx.putImageData(pixels, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-in';
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(paint, 0, 0, cols * sw, rows * sh);
      ctx.globalCompositeOperation = 'source-over';
      // 3. the mist: the gradient once more, blurred, over the squares
      const haze = 255 * (document.documentElement.dataset.theme === 'light' ? MIST.light : MIST.dark);
      for (let i = 0; i < opened.length; i++) px4[i * 4 + 3] = opened[i] * haze;
      paintCtx.putImageData(pixels, 0, 0);
      mistCtx.clearRect(0, 0, mist.width, mist.height);
      mistCtx.drawImage(paint, 0, 0, cols / MIST_SCALE, rows / MIST_SCALE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(mist, 0, 0, mist.width * MIST_SCALE * sw, mist.height * MIST_SCALE * sh);

      // fade what the glows and the pointer lit
      const next: number[] = [];
      for (const i of active) {
        if (energy[i] < 0.02) {
          isActive[i] = 0;
          energy[i] = 0;
          continue;
        }
        energy[i] = reduce ? 0 : energy[i] * 0.93;
        next.push(i);
      }
      active = next;
    };

    const tick = (now: number) => {
      raf = 0;
      if (now - last >= 30) {
        last = now;
        spx += (px - spx) * 0.3;
        spy += (py - spy) * 0.3;
        step(now);
        if (!visible || document.hidden) return; // paused until the hero is back in view
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf && !reduce) raf = requestAnimationFrame(tick);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return; // touch and pen: no trail
      const r = stage.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
      if (!inside) {
        spx = px;
        spy = py;
      }
      inside = true;
      if (reduce) {
        spx = px;
        spy = py;
        step();
      } else wake();
    };
    stage.addEventListener('pointermove', move, on);
    stage.addEventListener('pointerdown', move, on);
    stage.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return; // a touch lifting off doesn't end the mouse's visit
      inside = false;
      if (reduce) step();
    }, on);
    const resize = () => {
      size();
      if (reduce) step(); // no frame loop under reduced motion: redraw the still glow now
    };
    addEventListener('resize', resize, on);
    document.addEventListener('visibilitychange', wake, on);
    const vis = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake();
    });
    vis.observe(stage);

    readColours();
    size();
    nextGlow = performance.now() + 300;
    document.fonts.ready.then(() => {
      if (ac.signal.aborted) return;
      buildAtlas();
      placeAnchor(); // the name's width changes once its font loads
      if (reduce) step();
    });
    if (reduce) step();
    else wake();

    const stopTheme = onThemeChange(() => {
      readColours();
      if (reduce) step();
    });

    return () => {
      ac.abort();
      stopTheme();
      vis.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={ref} className="field-canvas" aria-hidden="true" />;
}
