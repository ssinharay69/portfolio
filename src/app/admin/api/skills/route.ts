import { NextResponse } from 'next/server';
import { currentAdmin } from '@/auth';
import { suggestSkills } from '@/lib/admin/skill-suggest';

/** GET /admin/api/skills?q=rea → { ok, items }. Admin only (src/proxy.ts is the first lock, this the second). */
export async function GET(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false, items: [] }, { status: 401 });
  const q = new URL(req.url).searchParams.get('q') ?? '';
  return NextResponse.json(await suggestSkills(q), { headers: { 'Cache-Control': 'private, max-age=300' } });
}
