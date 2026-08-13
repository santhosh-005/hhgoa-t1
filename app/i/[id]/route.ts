import { etagFor, readLocalImage } from '@/lib/store';

/**
 * Serves shared images when the filesystem backend is in use (local dev and
 * self-hosted `next start`). On Vercel Blob the OG tag points straight at the
 * blob CDN and this route is never hit.
 *
 * Crawlers fetch OG images aggressively, so this is cached hard and answers
 * conditional requests.
 */

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const image = await readLocalImage(id.replace(/\.jpe?g$/i, ''));

  if (!image) return new Response('Not found', { status: 404 });

  const etag = etagFor(image);
  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  return new Response(new Uint8Array(image), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(image.length),
      ETag: etag,
      // Immutable: the id is content-addressed by randomness, never reused.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
