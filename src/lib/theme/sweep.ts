/**
 * The site's wave: a ring of ASCII characters grows out of what was clicked until it has crossed
 * the screen, and leaves the new state behind it: the other theme, or the next page.
 *
 * The browser's View Transitions give a still picture of the old page under the live new one. The new page is revealed by a moving clip, and a canvas on top hides the clip's edge
 * under character cells that flip from the old page colour to the new one in random order.
 *
 * Browsers without View Transitions, and reduced motion, change at once.
 */
const MS = 900;
const BAND = 0.2; // depth of the ring, as a share of the way it travels
const LEAVE = BAND / 2 / (1 + BAND); // when the ring's middle leaves the switch, 0..1 of the time
const CHARS = '.:;+*x#%@';

let running = false;

const colour = (el: Element, token: string) => getComputedStyle(el).getPropertyValue(token).trim();

/** Same cells, same order on every frame. */
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * `from`: what was clicked, where the ring starts. `change` may take a moment (loading a page): the old
 * picture holds until it is done. Returns false if a wave is already running, and then changes nothing.
 */
export function sweep(change: () => void | Promise<void>, from: Element): boolean {
  const root = document.documentElement;
  let site = document.querySelector('.df');
  if (running) return false; // a second click mid-sweep would cut the first one short
  if (!site || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void change();
    return true;
  }
  running = true;
  const W = innerWidth;
  const H = innerHeight;
  const box = from.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const narrow = W < 640;
  const CW = narrow ? 10 : 14;
  const CH = narrow ? 18 : 24;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const canvas = document.createElement('canvas');
  canvas.className = 'sweep';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  const before = colour(root, '--page');
  let after = before;
  let ink: string[] = [];

  root.classList.add('sweeping');
  const done = () => {
    canvas.remove();
    root.classList.remove('sweeping');
    running = false;
  };
  const shift = document.startViewTransition(async () => {
    await change();
    site = document.querySelector('.df') ?? site; // the next page may bring its own shell
    after = colour(root, '--page');
    ink = [colour(site!, '--glow-hot'), colour(site!, '--glow-cool')];
    site!.append(canvas);
  });
  shift.finished.then(done, done);
  shift.ready.then(
    () => {
      const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)); // to the furthest corner
      const at = (k: number) => k * (1 + BAND) - BAND / 2; // radius of the ring's middle, as a share of the way
      const clip = (k: number) => `circle(${Math.max(0, at(k) * far)}px at ${cx}px ${cy}px)`;
      root.animate(
        // three steps, as the ring's middle only leaves the switch a little after the start
        { clipPath: [clip(0), clip(LEAVE), clip(1)], offset: [0, LEAVE, 1] },
        { duration: MS, easing: 'linear', fill: 'both', pseudoElement: '::view-transition-new(root)' },
      );
      if (!g) return;
      g.scale(dpr, dpr);
      g.font = `600 ${narrow ? 14 : 18}px ${getComputedStyle(site!).fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const start = performance.now();
      const draw = () => {
        const k = (performance.now() - start) / MS;
        g.clearRect(0, 0, W, H);
        if (k >= 1 || !canvas.isConnected) return;
        const mid = at(k);
        for (let y = 0; y * CH < H; y++) {
          for (let x = 0; x * CW < W; x++) {
            const way = Math.hypot((x + 0.5) * CW - cx, (y + 0.5) * CH - cy) / far; // 0 at the switch, 1 at the furthest corner
            const p = (mid - way) / BAND + 0.5; // 0 at the leading edge of the ring, 1 at its tail
            if (p <= 0 || p >= 1) continue;
            const h = hash(x, y);
            // thin out towards both edges, solid in the middle where the clip runs
            if (Math.min(p, 1 - p) * 4 < h) continue;
            g.fillStyle = p > 0.25 + h * 0.5 ? after : before;
            g.fillRect(x * CW, y * CH, CW + 0.5, CH + 0.5);
            const dens = Math.sin(Math.PI * p);
            g.fillStyle = ink[h > 0.5 ? 0 : 1];
            g.fillText(CHARS[Math.min(CHARS.length - 1, Math.floor((dens * 0.8 + h * 0.2) * CHARS.length))], (x + 0.5) * CW, (y + 0.5) * CH);
          }
        }
        requestAnimationFrame(draw);
      };
      draw();
    },
    () => {}, // skipped (tab hidden): the change has happened anyway
  );
  return true;
}
