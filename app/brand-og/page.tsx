import type { Metadata } from 'next';

import BrandOgCanvas from '@/components/BrandOgCanvas';

/**
 * Renders the site's own link-preview image on a canvas.
 *
 * `scripts/shoot.mjs` visits this page and bakes the result to `public/og.jpg`,
 * which keeps the marketing preview drawn by the same engine as the frames
 * themselves. Kept out of the index — it's a build utility, not a page.
 */
export const metadata: Metadata = {
  title: 'Brand OG image',
  robots: { index: false, follow: false },
};

export default function BrandOgPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <BrandOgCanvas />
    </main>
  );
}
