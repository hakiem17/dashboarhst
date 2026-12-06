import React from 'react';

/**
 * Kontrol segmen ramah sentuh (pengganti <select> kecil).
 * options: [{ value, label }]  ·  setiap segmen minimal 44px.
 */
export default function SegmentedControl({ options, value, onChange, ariaLabel, className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100 dark:bg-slate-900/80 border border-zinc-200 dark:border-slate-700/70 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`press min-h-11 min-w-11 px-3.5 rounded-lg text-sm font-bold transition-colors ${
              active
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-zinc-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
