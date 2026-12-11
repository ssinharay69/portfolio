import { connectDB } from '@/lib/db/connect';
import { Settings, StoredFile } from '@/lib/db/models';

/**
 * GET /resume.pdf: the PDF uploaded in admin → Settings, read from the database.
 * Opens in the browser (inline) with a readable download name. The ETag is the file's hash,
 * so a browser that already has this version gets a quick 304 instead of the whole file.
 */
export async function GET(req: Request) {
  try {
    await connectDB();
    const meta = await StoredFile.findOne({ key: 'resume' }, { sha256: 1 }).lean();
    if (!meta)
      return new Response('No resume uploaded yet.', {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });

    const etag = `"${meta.sha256}"`;
    const headers = { ETag: etag, 'Cache-Control': 'public, max-age=0, must-revalidate' };
    if (req.headers.get('if-none-match') === etag)
      return new Response(null, { status: 304, headers });

    const [file, site] = await Promise.all([
      StoredFile.findOne({ key: 'resume' }).lean(),
      Settings.findOne({ key: 'site' }, { name: 1 }).lean(),
    ]);
    if (!file) return new Response('No resume uploaded yet.', { status: 404 });
    const download = `${(site?.name ?? 'resume').trim().replace(/[^\w.-]+/g, '-')}-Resume.pdf`;
    // .lean() returns the bytes as a BSON Binary, whose .buffer holds them
    const raw = file.data as unknown as Buffer | { buffer: Uint8Array };
    const bytes = new Uint8Array(Buffer.isBuffer(raw) ? raw : raw.buffer);
    return new Response(bytes, {
      headers: {
        ...headers,
        'Content-Type': 'application/pdf',
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': `inline; filename="${download}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('[resume] could not read', err);
    return new Response('The resume could not be loaded right now.', { status: 503 });
  }
}
