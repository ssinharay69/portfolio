'use client';
import { useEffect, useRef } from 'react';
import { cssRgb, onThemeChange } from './themeColor';

// cell size, CSS px; matches the dot grid in site.css. Phones get a finer grid so the field keeps its density.
const CELL = { wide: [16, 22], narrow: [11, 15] } as const;
const NARROW = 640; // px, same breakpoint as site.css
const RADIUS = 200; // how far the pointer reaches, CSS px
const ANCHOR_R = { wide: 170, narrow: 95 } as const; // the steady glow above-right of the name
const DOTS = 8; // halftone steps: a lit cell's dot grows (and brightens) with its energy
// the gradient behind the squares: soft spots of colour that swell up in random places, drift a little and fade out
const SPOTS = { wide: 8, narrow: 6 } as const; // how many at once
const SPOT_R = [0.19, 0.38]; // radius range, as a share of the hero's longer side
const SPOT_MS = 13000; // a spot's turn; the spots take theirs evenly staggered, so the hero is never empty
const SPOT_LIFE = [0.8, 1]; // how much of its turn a spot is lit
const SPOT_SPEED = [6, 18]; // drift, CSS px per second
const GRAIN_MS = 2600; // how slowly the uneven squares in a spot change
const DEPTH = 0.62; // how uneven the squares inside a spot are: 0 = all alike, 1 = some vanish
const LIGHT_TOP = 0.92; // how far a spot opens its squares, 0..1; the pointer opens them further
const CALM = 1.9; // the squares shrink towards the hero text inside an oval this many times its size
const CALM_MIN = 0.3; // … down to this share of their size behind it
const HALO = 0.34; // the glow around the squares: its strength where a square is fully open
const MARK = { wide: [0.65, 0.49, 0.27, 0.31], narrow: [0.5, 0.36, 0.47, 0.15] } as const; // where the </> mark turns: centre x, y and reach, as shares of the hero. No glow there, so its solid backing leaves no cut-out
const LIGHT_IN_MS = 1400; // they fade in on arrival

/**
 * The hero background: a faint grid of dots. Lit dots grow into halftone squares (bigger and
 * brighter with more energy); the pointer's trail fades in about half a second.
 *
 * Colour: the squares are windows onto a gradient. It comes in soft spots of the theme's greens and blues that
 * swell up in random places, drift a little and fade out, like breathing. Each one runs from one colour at its
 * heart to another at its rim, and they blend where they meet. Squares open wider where a spot is stronger;
 * each has its own depth, so a spot's surface is uneven, and at the rim
 * only some of them light.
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
 * - the gradient's spots come and go on their own. Phones get fewer.
 *
 * Reduced motion: no trail; the spots and the steady glow are drawn once, still.
 * Touch: no interaction (a tapped trail would linger); the spots still play. Off screen or tab hidden: nothing runs.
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
    let opened = new Float32Array(0); // how strong the glow is at each square in this frame
    let calm = new Float32Array(0); // 1 in the open, falling to CALM_MIN behind the hero text
    const atlas = document.createElement('canvas');
    const paint = document.createElement('canvas'); // the gradient, one pixel per cell
    const paintCtx = paint.getContext('2d')!;
    let pixels = new ImageData(1, 1);
    let colours: number[][] = [];
    const between = ([a, b]: readonly number[]) => a + Math.random() * (b - a);
    type Spot = { x: number; y: number; vx: number; vy: number; r: number; t0: number; life: number; now: number; hue: number };
    const spots: Spot[] = [];
    let hue = Math.floor(Math.random() * 6); // the next spot's colour: green and blue take turns
    let drift = 0; // the spots' own clock; it stands still while the hero is off screen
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

    /** The theme's colours for the spots. */
    const readColours = () => {
      colours = Array.from({ length: 6 }, (_, n) => cssRgb(stage, `--grad-${n + 1}`, n % 2 ? [76, 196, 228] : [16, 185, 129]));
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

    /** A cheap, stable 0..1 hash: the same cell always gives the same value. */
    const hash = (i: number, slot: number) => {
      let h = Math.imul(i ^ Math.imul(slot, 0x9e3779b1), 0x85ebca6b);
      h ^= h >>> 13;
      h = Math.imul(h, 0xc2b2ae35);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    /** A new spot, in the emptiest of a few random places, whose turn starts at `t0`. */
    const spawn = (t0: number): Spot => {
      const W = cols * CW;
      const H = rows * CH;
      let x = 0;
      let y = 0;
      let best = -1;
      for (let tries = 0; tries < 6; tries++) {
        const tx = Math.random();
        const ty = Math.random();
        const room = Math.min(9, ...spots.map((o) => Math.hypot((o.x - tx) * W, (o.y - ty) * H) / Math.max(W, H)));
        if (room > best) [x, y, best] = [tx, ty, room];
      }
      const a = Math.random() * Math.PI * 2;
      const v = between(SPOT_SPEED) / 1000;
      const life = between(SPOT_LIFE) * SPOT_MS;
      hue = (hue + 1) % 6;
      return { x, y, vx: (Math.cos(a) * v) / W, vy: (Math.sin(a) * v) / H, r: between(SPOT_R), t0, life, now: 0, hue };
    };

    /** Let the spots live: swell in, hold, fade out, and start again somewhere else. */
    const breathe = (dt: number) => {
      const count = cols * CW < NARROW ? SPOTS.narrow : SPOTS.wide;
      while (spots.length < count) spots.push(spawn(drift - (spots.length / count) * SPOT_MS));
      spots.length = count;
      for (let n = 0; n < count; n++) {
        if (drift - spots[n].t0 >= SPOT_MS) spots[n] = spawn(spots[n].t0 + SPOT_MS);
        const g = spots[n];
        const p = (drift - g.t0) / g.life;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        const env = Math.max(0, Math.min(1, p / 0.35, (1 - p) / 0.4));
        g.now = env * env * (3 - 2 * env);
      }
    };

    /** The steady glow by the name. */
    const ambient = (now: number) => {
      if (anchor) light(anchor.x, anchor.y, cols * CW < NARROW ? ANCHOR_R.narrow : ANCHOR_R.wide, reduce ? 0.45 : 0.42 + 0.06 * Math.sin(now / 700));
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
      breathe(reduce ? 0 : dt);
      const at = spots.map((g) => ({ x: g.x * W, y: g.y * H, r: g.r * long * (0.7 + 0.3 * g.now), now: g.now, a: colours[g.hue], b: colours[(g.hue + 1) % 6] }));
      const slot = Math.floor(drift / GRAIN_MS);
      const turn = drift / GRAIN_MS - slot;
      const mix = turn * turn * (3 - 2 * turn);
      const sw = CW * dpr;
      const sh = CH * dpr;
      const px4 = pixels.data;

      // 1. the squares, as plain shapes: how wide each one opens
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < energy.length; i++) {
        const x = i % cols;
        const y = (i - x) / cols;
        const cx = (x + 0.5) * CW;
        const cy = (y + 0.55) * CH;
        const e = energy[i];
        // the spots' colours here, weighted by how near each one is
        let red = 0;
        let green = 0;
        let blue = 0;
        let sum = 0;
        let dark = 1;
        for (const g of at) {
          const dx = cx - g.x;
          const dy = cy - g.y;
          const far = (dx * dx + dy * dy) / (g.r * g.r);
          const q = Math.max(0, 1 - Math.sqrt(far));
          const c = q * q * (3 - 2 * q) * g.now;
          const w = c + (0.03 * (0.1 + g.now)) / (1 + far * far); // a trace everywhere, so the pointer's trail has the nearest spot's shade
          red += (g.b[0] + (g.a[0] - g.b[0]) * q) * w;
          green += (g.b[1] + (g.a[1] - g.b[1]) * q) * w;
          blue += (g.b[2] + (g.a[2] - g.b[2]) * q) * w;
          sum += w;
          dark *= 1 - c;
        }
        // uneven squares: each has its own depth, and at the rim only some light; they change by fading, never by flickering
        const cover = 1 - dark;
        let base = 0;
        let mist = 0; // the same without the unevenness, for the soft glow
        if (cover > 0.005) {
          const h = hash(i, slot);
          const luck = h + (hash(i, slot + 1) - h) * mix;
          const keep = Math.max(0, Math.min(1, (cover * 1.8 + 0.08 - luck) / 0.22));
          mist = cover * 0.72 * fade;
          base = cover ** 0.75 * (0.12 + 0.88 * keep) * (1 - DEPTH * luck) * LIGHT_TOP * fade;
        }
        const open = Math.max(base, e) * calm[i];
        opened[i] = Math.max(mist, e) * calm[i];
        const o = i * 4;
        px4[o] = red / sum;
        px4[o + 1] = green / sum;
        px4[o + 2] = blue / sum;
        px4[o + 3] = 255;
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
      // 3. the glow: the same colours, stretched smoothly, under the squares; only the bigger ones give much
      const [mx, my, mw, mh] = W < NARROW ? MARK.narrow : MARK.wide;
      for (let i = 0; i < opened.length; i++) {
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

      // fade what the pointer and the steady glow lit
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
