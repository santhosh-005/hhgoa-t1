import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { EVENT } from '@/lib/brand';
import { getShare } from '@/lib/store';

/**
 * The page a shared link points at.
 *
 * Its whole job is to make the X preview show the real graphic, so the OG tags
 * are built from the stored record and the image URL is always absolute —
 * crawlers do not resolve relative paths.
 */

export const dynamic = 'force-dynamic';

async function absolute(pathOrUrl: string) {
  if (pathOrUrl.startsWith('http')) return pathOrUrl;
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}${pathOrUrl}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const share = await getShare(id);

  if (!share) {
    return { title: 'Frame not found · HH Goa 2026' };
  }

  const imageUrl = await absolute(share.imageUrl);
  const who = share.name || 'A builder';
  const title = `${who} is heading to Hacker House Goa 2026`;
  const description = share.title
    ? `${share.title} · ${EVENT.dates} · ${EVENT.place}. Make yours at ${EVENT.hashtag}.`
    : `${EVENT.dates} · ${EVENT.place}. Make yours at ${EVENT.hashtag}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const share = await getShare(id);
  if (!share) notFound();

  const imageUrl = await absolute(share.imageUrl);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col items-center justify-center gap-8 px-5 py-14">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border-4 border-hh-yellow bg-hh-green-deep shadow-2xl">
        {/* Plain <img>: the source is a runtime blob/route URL, not a build-time asset. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={`${share.name || 'Builder'} — HH Goa 2026 ${share.format === 'pfp' ? 'frame' : 'pass'}`}
          width={1200}
          height={630}
          className="block h-auto w-full"
        />
      </div>

      <div className="text-center">
        <p className="font-display text-4xl leading-none text-hh-cream sm:text-5xl">
          {share.name || 'A builder'} is in
        </p>
        {share.title ? (
          <p className="mt-3 text-sm tracking-[0.2em] text-hh-yellow uppercase">{share.title}</p>
        ) : null}
        <p className="mt-4 text-xs tracking-[0.18em] text-hh-cream/70 uppercase">
          {EVENT.dates} · {EVENT.place}
        </p>
      </div>

      <Link
        href="/"
        className="rounded-full bg-hh-yellow px-8 py-4 text-sm font-bold tracking-[0.15em] text-hh-green uppercase transition hover:brightness-105"
      >
        Make your own {EVENT.hashtag}
      </Link>
    </main>
  );
}
