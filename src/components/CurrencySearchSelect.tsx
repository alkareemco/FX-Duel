import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WORLD_CURRENCIES, WORLD_CURRENCY_MAP } from '../data/worldCurrencies';
import type { CurrencyCode } from '../types/fx';
import { formatExchangeRate } from '../utils/currencies';
import { CurrencyFlag } from './CurrencyFlag';

interface CurrencySearchSelectProps {
  id: string;
  label: string;
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
  usdRates: Record<string, number>;
}

const POPULAR_CODES = ['HKD', 'AUD', 'IDR', 'USD', 'SGD', 'CHF', 'EUR', 'GBP', 'JPY', 'KWD', 'MYR', 'THB'];

export function CurrencySearchSelect({
  id,
  label,
  value,
  onChange,
  usdRates,
}: CurrencySearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedMeta = WORLD_CURRENCY_MAP[value.toUpperCase()];

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 15);

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const popularSet = new Set(POPULAR_CODES);
      const popular = POPULAR_CODES.map((c) => WORLD_CURRENCY_MAP[c]).filter(Boolean);
      const rest = WORLD_CURRENCIES.filter((c) => !popularSet.has(c.code));
      return [...popular, ...rest];
    }
    return WORLD_CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400"
      >
        {label}
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="platinum-inset flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:border-slate-900/30 dark:hover:border-white/25 focus-visible:outline-2 focus-visible:outline-[#00ADD8]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <CurrencyFlag code={value} size="md" />
          <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-zinc-100">
            {value}
          </span>
          <span className="truncate text-xs text-slate-600 dark:text-zinc-400">
            {selectedMeta ? selectedMeta.country : value}
          </span>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="platinum-card absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-slate-900/12 dark:border-white/10 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode atau negara..."
              aria-label="Cari mata uang"
              className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-500 dark:text-zinc-100 dark:placeholder-zinc-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-900/10 dark:divide-white/5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                Tidak ditemukan "{query}".
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = item.code === value.toUpperCase();
                const rate = usdRates[item.code] ?? item.fallbackPerUsd;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(item.code);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#00ADD8]/15 text-slate-900 dark:text-zinc-100'
                        : 'text-slate-800 hover:bg-slate-900/5 dark:text-zinc-200 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <CurrencyFlag code={item.code} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-bold text-slate-900 dark:text-zinc-100">
                            {item.code}
                          </span>
                          <span className="truncate text-slate-700 dark:text-zinc-300">
                            {item.country}
                          </span>
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-zinc-500">
                          {item.name}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono-tabular text-[11px] text-slate-600 dark:text-zinc-400">
                      {item.code === 'USD' ? '1.0000' : formatExchangeRate(rate)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
