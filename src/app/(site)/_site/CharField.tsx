'use client';
import { useEffect, useRef } from 'react';
import { cssRgb, onThemeChange } from './themeColor';

// cell size, CSS px; matches the dot grid in site.css. Phones get a finer grid so the field keeps its density.
const CELL = { wide: [16, 22], narrow: [11, 15] } as const;
const NARROW = 640; // px, same breakpoint as site.css
const RADIUS = 200; // how far the pointer reaches, CSS px
const ANCHOR_R = { wide: 170, narrow: 95 } as const; // the steady glow above-right of the name
// the drifting glows: several at once, mixed sizes, grainy edges
const GLOWS = { wide: [3, 5], narrow: [2, 3] } as const; // how many at once
const GLOW_R = { wide: [70, 320], narrow: [45, 150] } as const; // radius range, CSS px
const GLOW_MS = [4000, 7500]; // lifetime of one glow
const GLOW_SPEED = [6, 18]; // drift, CSS px per second
const GRAIN_MS = 380; // how often the grain pattern at the edges reshuffles
const DOTS = 8; // halftone steps: a lit cell's dot grows (and brightens) with its energy
// the gradient behind the squares: big soft lights, one per --grad colour, drifting on slow loops
const LIGHTS = 6;
const LIGHT_R = [0.24, 0.36]; // radius range, as a share of the hero's longer side
const LIGHT_MS = [33000, 78000]; // one loop, across and up and down
const LIGHT_TOP = 0.68; // how far the lights alone open a square, 0..1; glows and the pointer open it further
const CALM = 1.9; // the squares shrink towards the hero text inside an oval this many times its size
const CALM_MIN = 0.3; // … down to this share of their size behind it
const WARP = [0.1, 0.035]; // how far the lights' outlines bend, big waves and small ones, as a share of the longer side
const HALO = 0.34; // the glow around the squares: its strength where a square is fully open
const MARK = { wide: [0.65, 0.49, 0.27, 0.31], narrow: [0.5, 0.36, 0.47, 0.15] } as const; // where the </> mark turns: centre x, y and reach, as shares of the hero. No glow there, so its solid backing leaves no cut-out
const LIGHT_IN_MS = 1400; // they fade in on arrival

/**
 * The hero background: a faint grid of dots. Lit dots grow into halftone squares (bigger and
 * brighter with more energy); the pointer's trail fades in about half a second.
 *
 * Colour: the squares are windows onto a gradient. Six big soft lights with uneven outlines drift slowly behind the grid,
 * blending where they meet, and show only through the squares: each square opens wider where the
 * light is stronger. Where no light reaches, glows are green at the centre cooling to blue.
 * The squares shrink gradually towards the hero text so it stays readable.
 *
 * Cheap by design:
 * - the idle dots are a CSS background on the canvas, never drawn by script;
 * - only lit cells are drawn, from a pre-rendered atlas of dot sizes;
 * - the colours are one tiny picture, a pixel per cell, stretched over all the squares in one draw,
 *   and once more under them, smoothed, as their glow: no blur filter.
 *
 * Hints that it's interactive, without any pointer:
 * - a steady glow centred on the end of the name, breathing slowly (smaller on phones);
 * - a few glows of mixed sizes drift around the hero on their own, swelling in and fading out,
 *   drawn as halftone: the dots themselves grow towards a glow's centre.
 *   Dense at the centre, breaking into grain at the edges (each edge dot lights only by chance,
 *   and the pattern reshuffles slowly, so the edges shimmer). Phones get fewer, smaller glows
 *   that keep clear of the name.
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
    let calm = new Float32Array(0); // 1 in the open, falling to CALM_MIN behind the hero text
    const atlas = document.createElement('canvas');
    const paint = document.createElement('canvas'); // the gradient, one pixel per cell
    const paintCtx = paint.getContext('2d')!;
    let pixels = new ImageData(1, 1);
    let colours: number[][] = [];
    let hot: number[] = [];
    let cool: number[] = [];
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

    /** The theme's colours: the lights, and the glows' green centre and blue edge. */
    const readColours = () => {
      hot = cssRgb(stage, '--glow-hot', [52, 211, 153]);
      cool = cssRgb(stage, '--glow-cool', [76, 196, 228]);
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
      pixels = paintCtx.createImageData(cols, rows);
      ctx.setTransform(1, 0, 0, 1, 0, 0); // draw in device px, straight from the atlas
      buildAtlas();
      placeAnchor();
      settle();
    };

    /** Measure the hero text, so the squares shrink gradually towards it in an oval. */
    const settle = () => {
      const s = stage.getBoundingClientRect();
      calm = new Float32Array(cols * rows).fill(1);
      for (const el of stage.querySelectorAll('.who, .hint')) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        // an oval a little larger than the text, so its corners are covered too
        const ox = (b.left + b.right) / 2 - s.left;
        const oy = (b.top + b.bottom) / 2 - s.top;
        const ow = b.width * 0.56 + 16;
        const oh = b.height * 0.6 + 16;
        for (let i = 0; i < calm.length; i++) {
          const q = Math.hypot((((i % cols) + 0.5) * CW - ox) / ow, ((Math.floor(i / cols) + 0.55) * CH - oy) / oh);
          const d = Math.max(0, Math.min(1, (q - 1) / (CALM - 1)));
          calm[i] = Math.min(calm[i], CALM_MIN + (1 - CALM_MIN) * d * d * (3 - 2 * d));
        }
      }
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

    /** A cheap, stable 0..1 hash: the same cell and grain slot always give the same value. */
    const hash = (i: number, slot: number) => {
      let h = Math.imul(i ^ Math.imul(slot, 0x9e3779b1), 0x85ebca6b);
      h ^= h >>> 13;
      h = Math.imul(h, 0xc2b2ae35);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    /** Like `light`, but grainy: towards the edge, fewer dots light, picked by a slowly reshuffled hash. */
    const grain = (cx: number, cy: number, radius: number, peak: number, slot: number) => {
      const x0 = Math.max(0, Math.floor((cx - radius) / CW));
      const x1 = Math.min(cols - 1, Math.floor((cx + radius) / CW));
      const y0 = Math.max(0, Math.floor((cy - radius) / CH));
      const y1 = Math.min(rows - 1, Math.floor((cy + radius) / CH));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x * CW + CW / 2 - cx, y * CH + CH / 2 - cy);
          if (d >= radius) continue;
          const f = 1 - d / radius; // 1 at the centre, 0 at the edge
          const i = y * cols + x;
          if (hash(i, slot) > Math.min(1, f * 1.5)) continue; // solid core, scattered specks at the rim
          const e = Math.max(0.12, peak * Math.pow(f, 0.85));
          if (e > energy[i]) energy[i] = e;
          if (!isActive[i]) {
            isActive[i] = 1;
            active.push(i);
          }
        }
      }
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
        peak: 0.7 + Math.random() * 0.3,
      });
    };

    /** The steady glow by the name and the drifting glows. */
    const ambient = (now: number) => {
      if (anchor) light(anchor.x, anchor.y, cols * CW < NARROW ? ANCHOR_R.narrow : ANCHOR_R.wide, reduce ? 0.8 : 0.72 + 0.14 * Math.sin(now / 700));
      if (reduce) return;
      const dt = lastAmbient ? Math.min(100, now - lastAmbient) : 0;
      lastAmbient = now;
      const [lo, hi] = cols * CW < NARROW ? GLOWS.narrow : GLOWS.wide;
      if (glows.length < lo || (glows.length < hi && now >= nextGlow)) {
        spawn(now);
        nextGlow = now + 900 + Math.random() * 1600;
      }
      const slot = Math.floor(now / GRAIN_MS);
      glows = glows.filter((g) => {
        const p = (now - g.t0) / g.life;
        if (p >= 1) return false;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        // swell in, hold, fade out
        const env = p < 0.25 ? Math.sin((p / 0.25) * (Math.PI / 2)) : p > 0.7 ? Math.cos(((p - 0.7) / 0.3) * (Math.PI / 2)) : 1;
        grain(g.x, g.y, g.r * (0.75 + 0.25 * env), g.peak * env, slot);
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
      const [big, small] = WARP.map((w) => w * long);
      const f1 = (Math.PI * 2) / (0.42 * long);
      const f2 = (Math.PI * 2) / (0.15 * long);
      const t = drift / 9000;

      // 1. the squares, as plain shapes: how wide each one opens
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < energy.length; i++) {
        const x = i % cols;
        const y = (i - x) / cols;
        const cx = (x + 0.5) * CW;
        const cy = (y + 0.55) * CH;
        const e = energy[i];
        // the lights' colours here, weighted by how near each one is
        let red = 0;
        let green = 0;
        let blue = 0;
        let sum = 0;
        let dark = 1;
        // bend the space the lights are measured in, so their outlines are uneven and keep changing
        const bx = cx + big * (Math.sin(cy * f1 + t) + 0.6 * Math.sin((cx + cy) * f1 * 0.7 - t * 1.3)) + small * Math.sin(cy * f2 - cx * f1 + t * 2.1);
        const by = cy + big * (Math.cos(cx * f1 - t * 0.9) + 0.6 * Math.sin((cx - cy) * f1 * 0.8 + t * 1.1)) + small * Math.cos(cx * f2 + cy * f1 - t * 1.7);
        for (let n = 0; n < LIGHTS; n++) {
          const l = at[n];
          const dx = bx - l.x;
          const dy = by - l.y;
          if (Math.abs(dx) >= l.r || Math.abs(dy) >= l.r) continue;
          const q = 1 - Math.sqrt(dx * dx + dy * dy) / l.r;
          if (q <= 0) continue;
          const w = q * q * (3 - 2 * q);
          red += colours[n][0] * w;
          green += colours[n][1] * w;
          blue += colours[n][2] * w;
          sum += w;
          dark *= 1 - w;
        }
        // towards the edge fewer squares light, scattered like the small glows' rims but steady: no flicker
        const cover = 1 - dark;
        const keep = Math.max(0, Math.min(1, (cover * 2.4 + 0.2 - hash(i, 0)) / 0.3));
        const base = cover * (0.35 + 0.65 * keep) * LIGHT_TOP * fade;
        const open = (base + e * (1 - base)) * calm[i];
        opened[i] = open;
        if (open < 0.05) {
          px4[i * 4 + 3] = 0;
          continue;
        }
        // a touch of the glow's own green to blue, which takes over where no light reaches
        const own = 0.12;
        const all = sum + own;
        const o = i * 4;
        px4[o] = (red + (cool[0] + (hot[0] - cool[0]) * e) * own) / all;
        px4[o + 1] = (green + (cool[1] + (hot[1] - cool[1]) * e) * own) / all;
        px4[o + 2] = (blue + (cool[2] + (hot[2] - cool[2]) * e) * own) / all;
        px4[o + 3] = 255;
        ctx.globalAlpha = 0.15 + open * 0.77;
        ctx.drawImage(atlas, Math.min(DOTS - 1, Math.floor(open * DOTS)) * sw, 0, sw, sh, x * sw, y * sh, sw, sh);
      }
      // 2. the gradient, poured over the whole grid but kept only where there is a square
      paintCtx.putImageData(pixels, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-in';
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(paint, 0, 0, cols * sw, rows * sh);
      // 3. the glow: the same colours, stretched smoothly, under the squares; only the bigger ones give much
      const [mx, my, mw, mh] = W < NARROW ? MARK.narrow : MARK.wide;
      for (let i = 0; i < opened.length; i++) {
        if (!px4[i * 4 + 3]) continue;
        const x = (i % cols) + 0.5;
        const y = Math.floor(i / cols) + 0.5;
        const d = Math.max(0, Math.min(1, (Math.hypot((x / cols - mx) / mw, (y / rows - my) / mh) - 1) / 0.7));
        px4[i * 4 + 3] = 255 * HALO * opened[i] ** 1.5 * d * d * (3 - 2 * d);
      }
      paintCtx.putImageData(pixels, 0, 0);
      ctx.globalCompositeOperation = 'destination-over';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(paint, 0, 0, cols * sw, rows * sh);
      ctx.globalCompositeOperation = 'source-over';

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
      settle();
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
