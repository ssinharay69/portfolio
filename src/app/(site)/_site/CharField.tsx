'use client';
import { useEffect, useRef } from 'react';
import { cssRgb, onThemeChange } from './themeColor';

const TINTS = 8;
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
// a click sends a ring out through the dots, fading as it goes
const RING_MS = 1700; // from the click to the ring's last dots
const RING_R = 720; // how far it travels, CSS px
const RING_W = 38; // half the ring's thickness, CSS px
const RINGS = 4; // at most this many at once; a further click drops the oldest
const GRAIN_MS = 380; // how often the grain pattern at the edges reshuffles
const DOTS = 6; // halftone steps: a lit cell's dot grows (and brightens) with its energy

/**
 * The hero background: a faint grid of dots. Lit dots grow into halftone squares (bigger and
 * brighter with more energy), green at the centre cooling to blue; the pointer's trail fades in
 * about half a second.
 *
 * Cheap by design:
 * - the idle dots are a CSS background on the canvas, never drawn by script;
 * - only lit cells are drawn, from a pre-rendered atlas of dot sizes and tints;
 * - only the area that was lit is cleared; the loop stops when everything has faded.
 *
 * Hints that it's interactive, without any pointer:
 * - a steady glow centred on the end of the name, breathing slowly (smaller on phones);
 * - a few glows of mixed sizes drift around the hero on their own, swelling in and fading out,
 *   drawn as halftone: the dots themselves grow towards a glow's centre.
 *   Dense at the centre, breaking into grain at the edges (each edge dot lights only by chance,
 *   and the pattern reshuffles slowly, so the edges shimmer). Phones get fewer, smaller glows
 *   that keep clear of the name.
 *
 * A mouse click sends a ring outwards through the dots (not on links, which do their own thing).
 *
 * Reduced motion: no trail, no rings and no drifting glows; the steady glow is drawn once, still.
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
    let quick = new Uint8Array(0); // cells a ring has lit: they go dark fast, so the ring stays a ring and not a disc
    const atlas = document.createElement('canvas');
    let dirty: [number, number, number, number] | null = null; // x0, y0, x1, y1 in cells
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
    let rings: { x: number; y: number; t0: number }[] = [];
    let nextGlow = 0;
    let lastAmbient = 0;

    const buildAtlas = () => {
      atlas.width = DOTS * CW * dpr;
      atlas.height = TINTS * CH * dpr;
      const a = atlas.getContext('2d')!;
      a.setTransform(dpr, 0, 0, dpr, 0, 0);
      // green centre → blue edge, from the theme's tokens (darker shades in the light theme)
      const GREEN = cssRgb(stage, '--glow-hot', [52, 211, 153]);
      const BLUE = cssRgb(stage, '--glow-cool', [76, 196, 228]);
      for (let t = 0; t < TINTS; t++) {
        const k = t / (TINTS - 1); // 0 = blue edge, 1 = green centre
        a.fillStyle = `rgb(${GREEN.map((g, i) => Math.round(BLUE[i] + (g - BLUE[i]) * k)).join(',')})`;
        // halftone dots, centred where the idle dot sits (50% across, 55% down), small to large
        for (let k = 0; k < DOTS; k++) {
          const side = 1.5 + (Math.min(CW, CH) * 0.62 - 1.5) * (k / (DOTS - 1));
          a.fillRect(k * CW + CW / 2 - side / 2, t * CH + CH * 0.55 - side / 2, side, side);
        }
      }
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
      quick = new Uint8Array(cols * rows);
      active = [];
      dirty = null;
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

    /** Lights cells near the pointer, draws lit cells, fades them. Returns true while any stay lit. */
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

    /** The click rings: fast at first, slowing and thinning out as they widen. */
    const ripple = (now: number) => {
      rings = rings.filter((ring) => now - ring.t0 < RING_MS);
      for (const ring of rings) {
        const p = Math.max(0, (now - ring.t0) / RING_MS);
        const radius = RING_R * (1 - Math.pow(1 - p, 1.6));
        const peak = Math.pow(1 - p, 0.8);
        const reach = radius + RING_W;
        const x0 = Math.max(0, Math.floor((ring.x - reach) / CW));
        const x1 = Math.min(cols - 1, Math.floor((ring.x + reach) / CW));
        const y0 = Math.max(0, Math.floor((ring.y - reach) / CH));
        const y1 = Math.min(rows - 1, Math.floor((ring.y + reach) / CH));
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const off = Math.abs(Math.hypot(x * CW + CW / 2 - ring.x, y * CH + CH / 2 - ring.y) - radius);
            if (off >= RING_W) continue;
            const e = peak * (1 - off / RING_W);
            const i = y * cols + x;
            if (e < 0.02 || e <= energy[i]) continue;
            energy[i] = e;
            quick[i] = 1;
            if (!isActive[i]) {
              isActive[i] = 1;
              active.push(i);
            }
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
      if (rings.length) ripple(now);

      // clear only what was drawn last frame
      if (dirty) {
        const [x0, y0, x1, y1] = dirty;
        ctx.clearRect(x0 * CW * dpr, y0 * CH * dpr, (x1 - x0 + 1) * CW * dpr, (y1 - y0 + 1) * CH * dpr);
      }
      dirty = null;
      const sw = CW * dpr;
      const sh = CH * dpr;
      const next: number[] = [];
      for (const i of active) {
        const e = energy[i];
        if (e < 0.02) {
          isActive[i] = 0;
          energy[i] = 0;
          quick[i] = 0;
          continue;
        }
        const x = i % cols;
        const y = (i - x) / cols;
        const c = Math.min(DOTS - 1, Math.floor(e * DOTS));
        const t = Math.min(TINTS - 1, Math.floor(e * TINTS));
        ctx.globalAlpha = 0.12 + e * 0.75;
        ctx.drawImage(atlas, c * sw, t * sh, sw, sh, x * sw, y * sh, sw, sh);
        dirty = dirty
          ? [Math.min(dirty[0], x), Math.min(dirty[1], y), Math.max(dirty[2], x), Math.max(dirty[3], y)]
          : [x, y, x, y];
        energy[i] = reduce ? 0 : e * (quick[i] ? 0.72 : 0.93);
        next.push(i);
      }
      ctx.globalAlpha = 1;
      active = next;
      return active.length > 0;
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
    stage.addEventListener('pointerdown', (e) => {
      move(e);
      if (reduce || e.pointerType !== 'mouse' || e.button !== 0) return;
      if ((e.target as Element).closest('a, button')) return;
      rings = [...rings.slice(1 - RINGS), { x: px, y: py, t0: performance.now() }];
    }, on);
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
      buildAtlas();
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
