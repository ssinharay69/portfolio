/** A CSS colour token ("#rrggbb") read from an element, as [r, g, b]. Falls back if missing or not hex. */
export function cssRgb(el: Element, token: string, fallback: [number, number, number]): number[] {
  const v = getComputedStyle(el).getPropertyValue(token).trim();
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Calls `fn` whenever the site theme (<html data-theme>) changes. Returns a stop function. */
export function onThemeChange(fn: () => void) {
  const mo = new MutationObserver(fn);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => mo.disconnect();
}
