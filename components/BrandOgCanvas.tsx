'use client';

import { useEffect, useRef, useState } from 'react';

import { ensureFonts } from '@/lib/render';
import { OG_SIZE, renderBrandOg } from '@/lib/render/ogcard';

/** Draws the static brand OG so the screenshot harness can bake it to a file. */
export default function BrandOgCanvas() {
  const holder = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    ensureFonts().then(() => {
      if (!alive || !holder.current) return;
      holder.current.replaceChildren(renderBrandOg());
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div>
      <div
        ref={holder}
        data-ready={ready}
        className="[&>canvas]:h-auto [&>canvas]:w-full [&>canvas]:max-w-3xl [&>canvas]:rounded-xl"
        style={{ aspectRatio: `${OG_SIZE.w} / ${OG_SIZE.h}` }}
      />
      <p className="mt-4 text-center text-[11px] tracking-[0.16em] text-hh-cream/50 uppercase">
        {OG_SIZE.w}×{OG_SIZE.h} · baked to public/og.jpg by npm run verify
      </p>
    </div>
  );
}
