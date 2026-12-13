'use client';
import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { lookupCity } from '@/lib/admin/actions';
import { formatPlace, type Place } from '@/lib/admin/schemas';

/**
 * "Use my current location": the browser's position (asks permission), then the city name
 * from OpenStreetMap. Fills the draft; nothing is stored until Save.
 */
export function LocationPicker({
  place,
  location,
  onPick,
}: {
  place: Place | null;
  location: string;
  onPick: (place: Place) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function locate() {
    setError('');
    if (!('geolocation' in navigator)) return setError('This browser cannot share its location.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const r = await lookupCity(coords.latitude, coords.longitude).catch(() => null);
        setBusy(false);
        if (!r) return setError('Could not reach the server. Try again.');
        if (!r.ok) return setError(r.message);
        onPick(r.place);
      },
      (e) => {
        setBusy(false);
        setError(
          e.code === e.PERMISSION_DENIED
            ? 'Location access was blocked. Allow it for this site in the browser, then try again.'
            : 'The browser could not find your position. Try again.'
        );
      },
      { timeout: 15000, maximumAge: 600000 }
    );
  }

  return (
    <div className="f">
      <span className="lbl">Location</span>
      <div className="row-between" style={{ gap: 12 }}>
        <span>
          {place ? (
            <>
              {place.city} <span className="hint">({place.lat.toFixed(2)}, {place.lon.toFixed(2)})</span>
            </>
          ) : location ? (
            location
          ) : (
            <span className="hint">Not set</span>
          )}
        </span>
        <button type="button" className="btn btn-s" onClick={locate} disabled={busy}>
          <LocateFixed size={15} aria-hidden />
          {busy ? 'Locating…' : 'Use my current location'}
        </button>
      </div>
      {error ? (
        <span className="f-err" role="alert">
          {error}
        </span>
      ) : (
        <span className="hint">
          Status bar shows “{place ? formatPlace(place) : location || '—'}”. City name from © OpenStreetMap contributors.
        </span>
      )}
    </div>
  );
}
