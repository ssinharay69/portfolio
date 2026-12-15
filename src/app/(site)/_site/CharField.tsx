'use client';
import { useEffect, useRef } from 'react';
import { cssRgb, onThemeChange } from './themeColor';

const RAMP = '.:-=+*#';
const TINTS = 8;
// cell size, CSS px; matches the dot grid in site.css. Phones get a finer grid so the field keeps its density.
const CELL = { wide: [16, 22], narrow: [11, 15] } as const;
const NARROW = 640; // px, same breakpoint as site.css
const RADIUS = 200; // how far the pointer reaches, CSS px
const ANCHOR_R = 170; // the steady glow above-right of the name (desktop only)
const GHOST_R = 140; // the random glows
const GHOST_MS = 900; // how long a ghost stroke lasts
const GHOST_EVERY = [1500, 3000]; // ms between ghost strokes
const LINE = 16; // dots joined by a ghost line
const LINE_MS = 520; // how long a ghost line takes to draw itself
const LINE_EVERY = [900, 2200]; // ms between ghost lines
const LINE_PEAK = 0.5; // faint: a ghost, not a highlight
const LINE_GLYPHS = 2; // atlas cells after RAMP: a horizontal and a vertical hairline

/**
 * The hero background: a faint grid of dots. Near the pointer they turn into : - = + * #,
 * green at the centre cooling to blue, and the trail fades in about half a second.
 *
 * Cheap by design:
 * - the idle dots are a CSS background on the canvas, never drawn by script;
 * - only lit cells are drawn, from a pre-rendered glyph atlas (no fillText per frame);
 * - only the area that was lit is cleared; the loop stops when everything has faded.
 *
 * Hints that it's interactive, without any pointer:
 * - desktop only (mouse and a screen 768px or wider): a steady glow centred on the end of the name, breathing slowly;
 * - every couple of seconds a "ghost cursor" sweeps a short stroke somewhere in the hero
 *   (paused while the real pointer is in the hero);
 * - every second or two a straight ghost line joins 16 dots, horizontal or vertical, then fades.
 *   These run by themselves on every screen and ignore the pointer.
 *
 * Reduced motion: no trail, no ghosts and no lines; the steady glow is drawn once, still.
 * Touch: no interaction (a tapped trail would linger); the ghost strokes still play. Off screen or tab hidden: nothing runs.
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
    // the glow by the name is a hint for mouse users; phones and tablets only get the ghost strokes
    const desktop = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');

    let dpr = 1;
    let CW: number = CELL.wide[0];
    let CH: number = CELL.wide[1];
    let cols = 0;
    let rows = 0;
    let energy = new Float32Array(0);
    let active: number[] = [];
    let isActive = new Uint8Array(0);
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
    type Ghost = { x: number; y: number; dx: number; dy: number; t0: number };
    let ghosts: Ghost[] = [];
    let nextGhost = 0;
    type Line = { x: number; y: number; dx: number; dy: number; t0: number };
    let lines: Line[] = [];
    let nextLine = 0;
    let glyph = new Int8Array(0); // per cell: -1 = by energy, 0 = horizontal line, 1 = vertical line

    const buildAtlas = () => {
      atlas.width = (RAMP.length + LINE_GLYPHS) * CW * dpr;
      atlas.height = TINTS * CH * dpr;
      const a = atlas.getContext('2d')!;
      a.setTransform(dpr, 0, 0, dpr, 0, 0);
      a.font = `500 ${CW < CELL.wide[0] ? 8 : 11}px ${getComputedStyle(stage).fontFamily}`;
      a.textAlign = 'center';
      a.textBaseline = 'middle';
      // green centre → blue edge, from the theme's tokens (darker shades in the light theme)
      const GREEN = cssRgb(stage, '--glow-hot', [52, 211, 153]);
      const BLUE = cssRgb(stage, '--glow-cool', [76, 196, 228]);
      for (let t = 0; t < TINTS; t++) {
        const k = t / (TINTS - 1); // 0 = blue edge, 1 = green centre
        a.fillStyle = `rgb(${GREEN.map((g, i) => Math.round(BLUE[i] + (g - BLUE[i]) * k)).join(',')})`;
        for (let c = 0; c < RAMP.length; c++) a.fillText(RAMP[c], c * CW + CW / 2, t * CH + CH / 2);
        // line cells are drawn edge to edge, so neighbouring cells join into one unbroken line
        const lx = RAMP.length * CW;
        a.fillRect(lx, t * CH + CH / 2 - 0.5, CW, 1); // horizontal
        a.fillRect(lx + CW + CW / 2 - 0.5, t * CH, 1, CH); // vertical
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
      glyph = new Int8Array(cols * rows).fill(-1);
      lines = [];
      active = [];
      dirty = null;
      ctx.setTransform(1, 0, 0, 1, 0, 0); // draw in device px, straight from the atlas
      buildAtlas();
      placeAnchor();
    };

    /** The top-right corner of the name's first line (measured on the text itself, not the h1 box). */
    const placeAnchor = () => {
      if (!desktop.matches) return void (anchor = null);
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

    /** Light one cell as part of a ghost line, drawn with the line's glyph. */
    const lightCell = (x: number, y: number, e: number, g: number) => {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      const i = y * cols + x;
      if (e > energy[i]) energy[i] = e;
      glyph[i] = g;
      if (!isActive[i]) {
        isActive[i] = 1;
        active.push(i);
      }
    };

    /** Straight ghost lines: 16 dots joined one after another, horizontal or vertical, on their own. */
    const ghostLines = (now: number) => {
      if (now >= nextLine && cols > 2 && rows > 2) {
        const vertical = Math.random() < 0.5;
        const span = vertical ? rows : cols;
        const len = Math.min(LINE, span);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const start = Math.floor(Math.random() * (span - len + 1)) + (dir < 0 ? len - 1 : 0);
        const across = Math.floor(Math.random() * (vertical ? cols : rows));
        lines.push(vertical
          ? { x: across, y: start, dx: 0, dy: dir, t0: now }
          : { x: start, y: across, dx: dir, dy: 0, t0: now });
        nextLine = now + LINE_EVERY[0] + Math.random() * (LINE_EVERY[1] - LINE_EVERY[0]);
      }
      lines = lines.filter((l) => {
        const reach = Math.min(LINE, Math.ceil(((now - l.t0) / LINE_MS) * LINE));
        const g = l.dy ? 1 : 0;
        // the drawn part holds while the head moves on; once complete, the whole line fades together
        for (let k = 0; k < reach; k++) lightCell(l.x + l.dx * k, l.y + l.dy * k, LINE_PEAK, g);
        return reach < LINE;
      });
    };

    /** The steady glow and the ghost strokes. */
    const ambient = (now: number) => {
      if (anchor) light(anchor.x, anchor.y, ANCHOR_R, reduce ? 0.8 : 0.72 + 0.14 * Math.sin(now / 700));
      if (reduce) return;
      ghostLines(now);
      if (!inside && now >= nextGhost) {
        const r = stage.getBoundingClientRect();
        const a = Math.random() * Math.PI * 2;
        const len = 90 + Math.random() * 120;
        ghosts.push({ x: 60 + Math.random() * (r.width - 120), y: 50 + Math.random() * (r.height * 0.6), dx: Math.cos(a) * len, dy: Math.sin(a) * len, t0: now });
        nextGhost = now + GHOST_EVERY[0] + Math.random() * (GHOST_EVERY[1] - GHOST_EVERY[0]);
      }
      ghosts = ghosts.filter((g) => {
        const p = (now - g.t0) / GHOST_MS;
        if (p >= 1) return false;
        const ease = 1 - Math.pow(1 - p, 2); // slows down at the end, like a hand
        light(g.x + g.dx * ease, g.y + g.dy * ease, GHOST_R, 0.85 * Math.sin(Math.PI * Math.min(1, p * 1.4)) + 0.1);
        return true;
      });
    };

    const step = (now = performance.now()) => {
      if (inside) light(spx, spy, RADIUS);
      ambient(now);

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
          glyph[i] = -1;
          continue;
        }
        const x = i % cols;
        const y = (i - x) / cols;
        const c = glyph[i] >= 0 ? RAMP.length + glyph[i] : Math.min(RAMP.length - 1, Math.floor(e * RAMP.length));
        const t = Math.min(TINTS - 1, Math.floor(e * TINTS));
        ctx.globalAlpha = 0.12 + e * 0.75;
        ctx.drawImage(atlas, c * sw, t * sh, sw, sh, x * sw, y * sh, sw, sh);
        dirty = dirty
          ? [Math.min(dirty[0], x), Math.min(dirty[1], y), Math.max(dirty[2], x), Math.max(dirty[3], y)]
          : [x, y, x, y];
        energy[i] = reduce ? 0 : e * 0.93;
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
    desktop.addEventListener('change', resize, on);
    document.addEventListener('visibilitychange', wake, on);
    const vis = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake();
    });
    vis.observe(stage);

    size();
    nextGhost = performance.now() + 600;
    nextLine = performance.now() + 300;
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
