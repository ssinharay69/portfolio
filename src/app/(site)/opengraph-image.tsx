import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { getExperience, getSiteSettings } from '@/lib/data';

/**
 * The link-preview image (LinkedIn, WhatsApp, X, Slack…), drawn from the database so it
 * follows admin edits. It mirrors the homepage: man-page header, the name, a command line.
 */
export const alt = 'Devfolio — portfolio of a frontend engineer';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const font = (file: string) => readFile(join(process.cwd(), 'src/assets/og', file));

export default async function OgImage() {
  const [s, jobs, regular, bold] = await Promise.all([
    getSiteSettings(),
    getExperience(),
    font('NotoSansMono-Regular.ttf'),
    font('NotoSansMono-Bold.ttf'),
  ]);
  const role = jobs[0]?.role ?? 'Frontend Engineer';
  const cmd = (s.name.split(' ')[0] ?? 'me').toLowerCase();
  // The hero line already says who and where; fall back to the current role and location.
  const line = s.heroLine || [role, s.location].filter(Boolean).join(' · ');

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: '#0a0a0a',
          backgroundImage: 'radial-gradient(circle, rgba(245,245,245,0.10) 1.5px, transparent 2px)',
          backgroundSize: '24px 33px',
          color: '#f5f5f5',
          fontFamily: 'Mono',
          padding: '44px 64px 56px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#4cc4e4', fontSize: 24 }}>
          <span>DEVFOLIO(1)</span>
          <span style={{ color: '#f5f5f5' }}>{`<${s.brand} />`}</span>
          <span>User Commands</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
          <div style={{ fontSize: 104, fontWeight: 700, lineHeight: 1, letterSpacing: -3, textTransform: 'lowercase' }}>
            {s.name}
          </div>
          <div style={{ display: 'flex', marginTop: 28, fontSize: 32 }}>
            <span style={{ color: '#4cc4e4' }}>$&nbsp;</span>
            <span>{cmd}&nbsp;</span>
            <span style={{ color: '#34d399', fontWeight: 700 }}>--hire</span>
            <span style={{ color: '#9ca3af' }}>&nbsp;|&nbsp;</span>
            <span style={{ color: '#34d399', fontWeight: 700 }}>--freelance</span>
          </div>
          <div style={{ display: 'flex', marginTop: 24, fontSize: 28, color: '#d1d1d1', maxWidth: 1000 }}>
            {line.slice(0, 120)}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Mono', data: regular, weight: 400 },
        { name: 'Mono', data: bold, weight: 700 },
      ],
    }
  );
}
