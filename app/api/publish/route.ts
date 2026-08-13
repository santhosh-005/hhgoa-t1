import { NextResponse } from 'next/server';

import { newShareId, saveShare } from '@/lib/store';

/**
 * Publishes a finished graphic so it can be linked with a working preview.
 *
 * Called only when someone taps Share to X on a device that can't attach files
 * directly. It is deliberately the last step in the flow: uploading before the
 * user has asked to share would make the tool slower for the people who only
 * want the download.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Comfortably above a 1600×900 JPEG, well below any platform limit. */
const MAX_BYTES = 6 * 1024 * 1024;

const FORMATS = new Set(['pfp', 'pass', 'team']);

function clean(value: FormDataEntryValue | null, max: number) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart form data.' }, { status: 400 });
  }

  const file = form.get('image');
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: 'No image was attached.' }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'That image is the wrong size.' }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  // Trust the bytes, not the declared content type: only accept a real JPEG.
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return NextResponse.json({ error: 'Expected a JPEG image.' }, { status: 415 });
  }

  const formatValue = clean(form.get('format'), 8);
  const format = (FORMATS.has(formatValue) ? formatValue : 'pass') as 'pfp' | 'pass' | 'team';

  try {
    const record = await saveShare(newShareId(), bytes, {
      format,
      name: clean(form.get('name'), 60),
      title: clean(form.get('title'), 60),
      role: clean(form.get('role'), 40),
    });

    const origin = new URL(request.url).origin;
    return NextResponse.json({
      id: record.id,
      pageUrl: `${origin}/p/${record.id}`,
      imageUrl: record.imageUrl.startsWith('http')
        ? record.imageUrl
        : `${origin}${record.imageUrl}`,
    });
  } catch (error) {
    console.error('[publish] failed', error);
    return NextResponse.json({ error: 'Could not publish that image.' }, { status: 500 });
  }
}
