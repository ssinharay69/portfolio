import { bootScript } from './bootScript';
import { BootDone } from './BootDone';

/**
 * Boot screen for a full page load: a terminal session in the centre of the screen that logs each file as the
 * browser downloads it, with a progress bar, over the page until the page is ready, so a slow
 * network never shows half-built UI. It is in the server HTML, so it covers the page from the
 * first paint; its inline script fills in the log while the page loads, before React.
 *
 * - Fast loads: its text only fades in after 250ms, so a quick load never flashes it.
 * - Link navigation: the site layout stays mounted, so it never shows again until a full reload.
 * - No JS: a <noscript> rule in the layout hides it. JS that never arrives: CSS hides it after 12s.
 * - Reduced motion: no fade, it just goes.
 */
export function Boot() {
  return (
    <div id="df-boot" className="boot" role="status" aria-label="Loading the page">
      <div className="boot-box">
        <p>
          <span className="boot-ps">$</span> devfolio --boot
        </p>
        {/* filled by the inline script, so React leaves its contents alone */}
        <div className="boot-live" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
      </div>
      <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      <BootDone />
    </div>
  );
}
