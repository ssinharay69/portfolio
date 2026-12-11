'use client';
import { useEffect, useRef } from 'react';

const RAMP = '.:-=+*#';
const TINTS = 8;
const CW = 16; // cell width, CSS px (matches the dot grid in site.css)
const CH = 22; // cell height, CSS px
const RADIUS = 200; // how far the pointer reaches, CSS px
const GREEN = [52, 211, 153];
const BLUE = [76, 196, 228];

/**
 * The hero background: a faint grid of dots. Near the pointer they turn into : - = + * #,
 * green at the centre cooling to blue, and the trail fades in about half a second.
 *
 * Cheap by design:
 * - the idle dots are a CSS background on the canvas, never drawn by script;
 * - only lit cells are drawn, from a pre-rendered glyph atlas (no fillText per frame);
 * - only the area that was lit is cleared; the loop stops when everything has faded.
 *
 * Reduced motion: no trail; cells light only under the pointer. Touch: tap or drag lights it.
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

    const buildAtlas = () => {
      atlas.width = RAMP.length * CW * dpr;
      atlas.height = TINTS * CH * dpr;
      const a = atlas.getContext('2d')!;
      a.setTransform(dpr, 0, 0, dpr, 0, 0);
      a.font = `500 11px ${getComputedStyle(stage).fontFamily}`;
      a.textAlign = 'center';
      a.textBaseline = 'middle';
      for (let t = 0; t < TINTS; t++) {
        const k = t / (TINTS - 1); // 0 = blue edge, 1 = green centre
        a.fillStyle = `rgb(${GREEN.map((g, i) => Math.round(BLUE[i] + (g - BLUE[i]) * k)).join(',')})`;
        for (let c = 0; c < RAMP.length; c++) a.fillText(RAMP[c], c * CW + CW / 2, t * CH + CH / 2);
      }
    };

    const size = () => {
      const r = stage.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      cols = Math.ceil(r.width / CW);
      rows = Math.ceil(r.height / CH);
      energy = new Float32Array(cols * rows);
      isActive = new Uint8Array(cols * rows);
      active = [];
      dirty = null;
      ctx.setTransform(1, 0, 0, 1, 0, 0); // draw in device px, straight from the atlas
      buildAtlas();
    };

    /** Lights cells near the pointer, draws lit cells, fades them. Returns true while any stay lit. */
    const step = () => {
      if (inside) {
        const x0 = Math.max(0, Math.floor((spx - RADIUS) / CW));
        const x1 = Math.min(cols - 1, Math.floor((spx + RADIUS) / CW));
        const y0 = Math.max(0, Math.floor((spy - RADIUS) / CH));
        const y1 = Math.min(rows - 1, Math.floor((spy + RADIUS) / CH));
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x * CW + CW / 2 - spx, y * CH + CH / 2 - spy);
            if (d >= RADIUS) continue;
            const i = y * cols + x;
            const e = Math.pow(1 - d / RADIUS, 1.6);
            if (e > energy[i]) energy[i] = e;
            if (!isActive[i] && energy[i] >= 0.02) {
              isActive[i] = 1;
              active.push(i);
            }
          }
        }
      }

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
          continue;
        }
        const x = i % cols;
        const y = (i - x) / cols;
        const c = Math.min(RAMP.length - 1, Math.floor(e * RAMP.length));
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
        if (!step() && !inside) return; // everything faded: stop until the pointer comes back
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const move = (e: PointerEvent) => {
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
    stage.addEventListener('pointerleave', () => { inside = false; if (reduce) step(); }, on);
    stage.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') inside = false; }, on);
    addEventListener('resize', size, on);

    size();
    document.fonts.ready.then(() => {
      if (!ac.signal.aborted) buildAtlas();
    });

    return () => {
      ac.abort();
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={ref} className="field-canvas" aria-hidden="true" />;
}
