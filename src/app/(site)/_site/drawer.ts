import { drawerTiming } from './motion';

const running = new WeakMap<HTMLElement, Animation>();

/**
 * Slide a block of details open or shut: its height grows or folds while its text sharpens from
 * the same blur as the rest of the page (`ty-ink` in site.css). The element must be displayed when
 * this is called; `done` runs once it has settled. Interrupted halfway, it turns back from where it is.
 */
export function slide(el: HTMLElement, open: boolean, done: () => void) {
  const cs = getComputedStyle(el);
  const last = running.get(el);
  const at = () => ({ height: `${el.getBoundingClientRect().height}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: cs.opacity });
  const now = last && at();
  last?.cancel();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const full = at();
  const shut = { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: '0' };
  const [from, to] = open ? [now ?? shut, full] : [now ?? full, shut];

  const lines = el.childElementCount > 0 && el.matches('.body') ? [...el.querySelectorAll<HTMLElement>('li, .stack')] : [el];
  const clean = () =>
    lines.forEach((l) => {
      l.classList.remove('ty-ch');
      l.style.animationDelay = '';
    });
  clean();
  if (open && !now) {
    lines.forEach((l, i) => {
      l.classList.add('ty-ch');
      l.style.animationDelay = `${Math.min(i * 50, 300)}ms`;
    });
  }

  el.style.overflow = 'hidden'; // not a keyframe: Safari may not animate it
  const move = el.animate([from, to], drawerTiming(parseFloat(full.height)));
  running.set(el, move);
  move.onfinish = () => {
    running.delete(el);
    el.style.overflow = '';
    if (!open) clean();
    done();
  };
}
