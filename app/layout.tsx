import type { Metadata, Viewport } from 'next';

import { EVENT } from '@/lib/brand';
import './globals.css';

const TITLE = 'Frame in Goa — HH Goa 2026 ID & PFP generator';
const DESCRIPTION =
  'Upload a photo, get a Hacker House Goa 2026 profile frame or Builder Pass in seconds. No login, no signup. Download it or post it straight to X.';

export const metadata: Metadata = {
  // Makes the OG image URL absolute; crawlers do not resolve relative paths.
  // Vercel sets VERCEL_URL automatically on every deployment.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'),
  ),
  title: { default: TITLE, template: '%s · Frame in Goa' },
  description: DESCRIPTION,
  applicationName: 'Frame in Goa',
  keywords: ['Hacker House Goa', 'HH Goa 2026', 'FrameInGoa', 'hackathon', 'Goa', 'builder pass'],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    siteName: 'Frame in Goa',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: TITLE }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/og.jpg'],
  },
  other: { 'format-detection': 'telephone=no' },
};

export const viewport: Viewport = {
  themeColor: '#0B6839',
  width: 'device-width',
  initialScale: 1,
  // Never block pinch-zoom: it's an accessibility failure, and the photo
  // gesture handler already calls preventDefault on the canvas itself.
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <a
          href="#generator"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-hh-yellow focus:px-5 focus:py-3 focus:text-sm focus:font-bold focus:text-hh-green"
        >
          Skip to the generator
        </a>
        {children}
        <footer className="border-t border-hh-cream/10 px-5 py-8 text-center">
          <p className="text-[10px] tracking-[0.2em] text-hh-cream/40 uppercase">
            Built for {EVENT.short} {EVENT.year} · {EVENT.hashtag} ·{' '}
            <a
              href="https://hhgoa.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline transition hover:text-hh-yellow"
            >
              hhgoa.com
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
