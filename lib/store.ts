import 'server-only';

import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Storage for shared graphics.
 *
 * The brief requires that a shared link's preview shows the *actual* generated
 * graphic. That is only possible if the image lives at a public URL a crawler
 * can fetch, so a share has to be persisted somewhere.
 *
 * Two backends, picked at runtime:
 *   • Vercel Blob when BLOB_READ_WRITE_TOKEN is present — the deployed path.
 *   • The local filesystem otherwise — so `npm run dev` works with no accounts,
 *     no signup and no configuration, which is also the spirit of the brief.
 *
 * Nothing here is a database. A share is one image plus a small JSON sidecar.
 */

export type ShareMeta = {
  id: string;
  imageUrl: string;
  format: 'pfp' | 'pass' | 'team';
  name: string;
  title: string;
  role: string;
  createdAt: string;
};

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const LOCAL_DIR = path.join(process.cwd(), '.data', 'shares');

/** Short, URL-safe, unguessable. 10 chars of base36 ≈ 52 bits. */
export function newShareId() {
  return randomBytes(8).toString('hex').slice(0, 10);
}

/* ------------------------------------------------------------------ *
 * Write
 * ------------------------------------------------------------------ */

export async function saveShare(
  id: string,
  image: Buffer,
  meta: Omit<ShareMeta, 'id' | 'imageUrl' | 'createdAt'>,
): Promise<ShareMeta> {
  const createdAt = new Date().toISOString();

  if (useBlob()) {
    const { put } = await import('@vercel/blob');
    const blob = await put(`frame-in-goa/${id}.jpg`, image, {
      access: 'public',
      contentType: 'image/jpeg',
      // The id is already random; adding a suffix would break the meta lookup.
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });

    const record: ShareMeta = { id, imageUrl: blob.url, createdAt, ...meta };
    await put(`frame-in-goa/${id}.json`, JSON.stringify(record), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });
    return record;
  }

  await mkdir(LOCAL_DIR, { recursive: true });
  const record: ShareMeta = { id, imageUrl: `/i/${id}.jpg`, createdAt, ...meta };
  await Promise.all([
    writeFile(path.join(LOCAL_DIR, `${id}.jpg`), image),
    writeFile(path.join(LOCAL_DIR, `${id}.json`), JSON.stringify(record)),
  ]);
  return record;
}

/* ------------------------------------------------------------------ *
 * Read
 * ------------------------------------------------------------------ */

export async function getShare(id: string): Promise<ShareMeta | null> {
  if (!/^[a-f0-9]{6,16}$/.test(id)) return null;

  if (useBlob()) {
    const { head } = await import('@vercel/blob');
    try {
      const meta = await head(`frame-in-goa/${id}.json`);
      const res = await fetch(meta.url, { next: { revalidate: 3600 } });
      if (!res.ok) return null;
      return (await res.json()) as ShareMeta;
    } catch {
      return null;
    }
  }

  try {
    const raw = await readFile(path.join(LOCAL_DIR, `${id}.json`), 'utf8');
    return JSON.parse(raw) as ShareMeta;
  } catch {
    return null;
  }
}

/** Local-backend only: the bytes behind `/i/[id].jpg`. */
export async function readLocalImage(id: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{6,16}$/.test(id)) return null;
  try {
    return await readFile(path.join(LOCAL_DIR, `${id}.jpg`));
  } catch {
    return null;
  }
}

/** Weak ETag for the image route so repeat crawls are cheap. */
export function etagFor(buf: Buffer) {
  return `"${createHash('sha1').update(buf).digest('hex').slice(0, 16)}"`;
}
