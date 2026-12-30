/**
 * Links the boot screen (BootDone.tsx) to the hero mark (HeroCanvas.tsx) on a full page load, so
 * the boot text breaks apart and its characters fly on to build the `</>` mark.
 *
 * The hero says when it is ready to start; the boot screen waits a moment for that, then lets go
 * and passes on where its characters were. If either side is missing or late, the other carries
 * on alone: the boot screen just fades, and the mark builds from all sides.
 */

/** Where the boot screen's characters were, in viewport CSS px: x, y, x, y, … */
export type Seats = Float32Array;

/** How long the boot text takes to come apart. The mark's characters set off over about the same time. */
export const BREAK_MS = 1700;

let tellBoot: (ready: boolean) => void = () => {};
const hero = new Promise<boolean>((resolve) => (tellBoot = resolve));

let left = false;
let letGo: (seats: Seats | null) => void = () => {};
const boot = new Promise<Seats | null>((resolve) => (letGo = resolve));

/** Boot screen: true once the hero mark can start, false if it can't or isn't ready within `ms`. */
export function waitForHero(ms: number): Promise<boolean> {
  return Promise.race([hero, new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
}

/** Boot screen: it is leaving. `seats` when its characters should become the mark, else null. */
export function leaveBoot(seats: Seats | null) {
  left = true;
  letGo(seats);
}

/** Hero: there will be no mark (no WebGL, Data Saver), so don't wait for it. */
export function noHero() {
  tellBoot(false);
}

/** Hero: ready to start. Resolves once the boot screen lets go; at once, with null, when it already has. */
export function joinBoot(): Promise<Seats | null> {
  tellBoot(true);
  const box = document.getElementById('df-boot');
  if (left || !box || box.hidden) return Promise.resolve(null);
  return boot;
}
