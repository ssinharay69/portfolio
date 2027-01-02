import { NextResponse } from 'next/server';
import { currentAdmin } from '@/auth';
import { searchSkills } from '@/lib/admin/skill-library';

/** GET /admin/api/skills?q=rea → { ok, items }: your own skills, then Stack Overflow's (ok is false when those couldn't be reached). Admin only (src/proxy.ts is the first lock, this the second). */
export async function GET(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false, items: [] }, { status: 401 });
  const q = new URL(req.url).searchParams.get('q') ?? '';
  return NextResponse.json(await searchSkills(q), { headers: { 'Cache-Control': 'no-store' } });
}
