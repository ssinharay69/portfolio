'use client';
import { useEffect, useState } from 'react';

/** "17:03 IST" in the owner's time zone. */
const clock = (timeZone: string) =>
  new Intl.DateTimeFormat('en-IN', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).format(new Date());

/**
 * The owner's local time, in the footer. The page is cached, so the server can't know the
 * time when it's read: without JS it shows only the place; with JS the clock appears and
 * moves on at each new minute.
 */
export function LocalTime({ city, timeZone }: { city: string; timeZone: string }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      setNow(clock(timeZone));
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [timeZone]);
  if (!city && !now) return null;
  return (
    <span className="time">
      {city}
      {city && now ? ' · ' : null}
      {now ? <time>{now}</time> : null}
    </span>
  );
}
