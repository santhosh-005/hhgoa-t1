'use client';

import { useId, type ReactNode } from 'react';

/* Small, unstyled-ish building blocks shared by the generator panels. */

export function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-hh-cream/15 bg-black/15 p-4 sm:p-5">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[11px] font-bold tracking-[0.22em] text-hh-yellow uppercase">
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  columns,
}: {
  label: string;
  value: T;
  options: { key: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  columns?: number;
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const active = option.key === value;
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.key)}
              title={option.hint}
              className={[
                'rounded-xl border px-2 py-2.5 text-[11px] font-bold tracking-[0.12em] uppercase transition',
                active
                  ? 'border-hh-yellow bg-hh-yellow text-hh-green'
                  : 'border-hh-cream/20 bg-transparent text-hh-cream/75 hover:border-hh-cream/50 hover:text-hh-cream',
              ].join(' ')}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  list,
  autoComplete,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  list?: readonly string[];
  autoComplete?: string;
  suffix?: ReactNode;
}) {
  const id = useId();
  const listId = `${id}-list`;

  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-[10px] font-bold tracking-[0.2em] text-hh-cream/60 uppercase">
        {label}
      </span>
      <span className="flex items-stretch gap-2">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          list={list ? listId : undefined}
          autoComplete={autoComplete}
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-hh-cream/20 bg-black/25 px-3 py-2.5 text-hh-cream placeholder:text-hh-cream/35 focus:border-hh-yellow focus:outline-none"
        />
        {suffix}
      </span>
      {list ? (
        <datalist id={listId}>
          {list.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      ) : null}
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={[
        'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[11px] font-bold tracking-[0.12em] uppercase transition',
        checked
          ? 'border-hh-yellow/70 text-hh-cream'
          : 'border-hh-cream/15 text-hh-cream/45 hover:border-hh-cream/35',
      ].join(' ')}
    >
      <span
        aria-hidden
        className={[
          'grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border text-[9px] leading-none',
          checked ? 'border-hh-yellow bg-hh-yellow text-hh-green' : 'border-hh-cream/35',
        ].join(' ')}
      >
        {checked ? '✓' : ''}
      </span>
      {label}
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  display?: string;
}) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-hh-cream/60 uppercase"
      >
        <span>{label}</span>
        {display ? <span className="text-hh-cream/40">{display}</span> : null}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-hh-cream/20 accent-hh-yellow"
      />
    </div>
  );
}

/** The scrolling ticker of builder classes, echoing hhgoa.com's marquee. */
export function Marquee({ items }: { items: readonly string[] }) {
  const run = [...items, ...items];
  return (
    <div
      aria-hidden
      className="relative overflow-hidden border-y border-hh-cream/15 bg-black/20 py-2"
    >
      <div className="hh-marquee-track flex w-max gap-8 whitespace-nowrap">
        {run.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className="flex items-center gap-8 text-[11px] font-bold tracking-[0.2em] text-hh-cream/45 uppercase"
          >
            {item}
            <span className="text-hh-pink">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
