import { EVENT } from '@/lib/brand';
import Generator from '@/components/Generator';

/**
 * The whole tool is one page. The brief is explicit — "no login wall, no signup
 * gate, it needs to work in one pass" — so there is no route to get lost in and
 * the upload control is reachable without scrolling on a phone.
 */

const STEPS = [
  { n: '01', label: 'Drop a photo', hint: 'JPG · PNG · WebP · HEIC' },
  { n: '02', label: 'Name your stack', hint: 'We assign your builder class' },
  { n: '03', label: 'Post it', hint: `Download or share ${EVENT.hashtag}` },
];

export default function Home() {
  return (
    <main id="generator">
      {/*
        Kept deliberately short on small screens. The brief says most people
        arrive on a phone, so the header's job is to be recognisable and then
        get out of the way — the canvas has to be visible without scrolling.
      */}
      <header className="relative overflow-hidden px-4 pt-6 pb-5 sm:px-6 sm:pt-14 sm:pb-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] font-bold tracking-[0.2em] text-hh-cream/70 uppercase sm:text-[11px] sm:tracking-[0.24em]">
              {EVENT.place} · {EVENT.dates}
            </p>
            <a
              href="https://hhgoa.com"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-hh-cream/25 px-3 py-1.5 text-[10px] font-bold tracking-[0.18em] text-hh-cream/80 uppercase transition hover:border-hh-yellow hover:text-hh-yellow sm:px-4 sm:py-2"
            >
              hhgoa.com ↗
            </a>
          </div>

          <h1 className="font-display mt-4 text-[clamp(2.75rem,11vw,8.5rem)] leading-[0.82] text-hh-cream sm:mt-6">
            Frame
            <br />
            <span className="text-hh-yellow">in Goa</span>
          </h1>

          <div className="hh-zigzag mt-4 max-w-md sm:mt-6" aria-hidden />

          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-hh-cream/75 sm:mt-6 sm:text-[15px]">
            Upload one photo. Walk away with a Hacker House Goa profile frame or a Builder Pass,
            sized for X and ready to post. No login. No signup. One pass, start to finish.
          </p>

          {/* Three across even on mobile — stacked, these cards alone pushed the
              canvas a full screen down. The hint line is desktop-only. */}
          <ol className="mt-5 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-3">
            {STEPS.map((step) => (
              <li
                key={step.n}
                className="rounded-xl border border-hh-cream/15 bg-black/15 px-2.5 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3.5"
              >
                <p className="font-display text-lg leading-none text-hh-yellow sm:text-2xl">
                  {step.n}
                </p>
                <p className="mt-1 text-[10px] leading-tight font-bold tracking-[0.04em] text-hh-cream uppercase sm:mt-1.5 sm:text-[13px]">
                  {step.label}
                </p>
                <p className="mt-0.5 hidden text-[11px] text-hh-cream/50 sm:block">{step.hint}</p>
              </li>
            ))}
          </ol>
        </div>
      </header>

      <Generator />
    </main>
  );
}
