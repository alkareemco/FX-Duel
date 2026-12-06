import { ArrowDownRight, ArrowUpRight, RefreshCw } from 'lucide-react';
import type { CurrencyCode, DailyMoversResult } from '../types/fx';
import { formatExchangeRate } from '../utils/currencies';
import { CurrencyFlag } from './CurrencyFlag';

interface LiveMoversPanelProps {
  movers: DailyMoversResult | null;
  isLoading: boolean;
  autoRefresh: boolean;
  lastUpdatedAt: string | null;
  onToggleAutoRefresh: () => void;
  onRefresh: () => void;
  onSelectTargetCurrency: (code: CurrencyCode) => void;
}

export function LiveMoversPanel({
  movers,
  isLoading,
  autoRefresh,
  lastUpdatedAt,
  onToggleAutoRefresh,
  onRefresh,
  onSelectTargetCurrency,
}: LiveMoversPanelProps) {
  const formattedClock = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : null;

  return (
    <section
      aria-labelledby="daily-movers-heading"
      className="platinum-card rounded-xl p-5"
    >
      <div className="flex flex-col gap-3 border-b border-slate-900/12 dark:border-white/10 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
            <span>Kurs Harian</span>
            {movers && (
              <span className="font-mono-tabular text-slate-500 dark:text-zinc-500">
                {movers.previousDate} — {movers.latestDate}
              </span>
            )}
            {formattedClock && (
              <span className="font-mono-tabular text-[#007FA3] dark:text-[#22C3E6]">
                Update {formattedClock}
              </span>
            )}
          </div>
          <h2
            id="daily-movers-heading"
            className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100"
          >
            Anjlok &amp; Naik Hari Ini
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={autoRefresh}
            data-testid="hot-auto-refresh-toggle"
            onClick={onToggleAutoRefresh}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              autoRefresh
                ? 'border-emerald-600/60 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/60 dark:text-emerald-300'
                : 'platinum-inset text-slate-600 dark:text-zinc-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                autoRefresh ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
              aria-hidden="true"
            />
            {autoRefresh ? 'Live 15d' : 'Jeda'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="platinum-inset inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-900/30 disabled:opacity-60 dark:text-zinc-200 dark:hover:border-white/25"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isLoading ? 'Memuat' : 'Refresh'}
          </button>
        </div>
      </div>

      {isLoading && !movers ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-2">
              {[0, 1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-11 animate-pulse rounded-lg bg-slate-900/10 dark:bg-white/5"
                />
              ))}
            </div>
          ))}
        </div>
      ) : !movers ? (
        <div className="platinum-inset mt-4 rounded-lg p-4 text-xs text-slate-600 dark:text-zinc-400">
          Data harian belum tersedia. Tekan Refresh untuk memuat ulang.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Top Fallers */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-400">
              <span className="inline-flex items-center gap-1.5">
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                Anjlok Terbesar
              </span>
              <span className="font-normal text-slate-500 dark:text-zinc-500">
                Pilih untuk Duel
              </span>
            </div>

            <div className="platinum-inset divide-y divide-slate-900/10 dark:divide-white/5 rounded-lg">
              {movers.topFallers.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onSelectTargetCurrency(item.code)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-900/5 dark:hover:bg-white/5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CurrencyFlag code={item.code} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-zinc-100">
                          {item.code}
                        </span>
                        <span className="truncate text-xs font-medium text-slate-700 dark:text-zinc-300">
                          {item.country}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-zinc-500">
                        {item.name}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono-tabular">
                    <div className="text-xs font-bold text-rose-700 dark:text-rose-400">
                      {item.usdValueChangePercent.toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      {formatExchangeRate(item.ratePerUsd)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Top Risers */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="inline-flex items-center gap-1.5">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                Naik Tertinggi
              </span>
              <span className="font-normal text-slate-500 dark:text-zinc-500">
                Pilih untuk Duel
              </span>
            </div>

            <div className="platinum-inset divide-y divide-slate-900/10 dark:divide-white/5 rounded-lg">
              {movers.topRisers.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onSelectTargetCurrency(item.code)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-900/5 dark:hover:bg-white/5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CurrencyFlag code={item.code} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-zinc-100">
                          {item.code}
                        </span>
                        <span className="truncate text-xs font-medium text-slate-700 dark:text-zinc-300">
                          {item.country}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-zinc-500">
                        {item.name}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono-tabular">
                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      +{item.usdValueChangePercent.toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      {formatExchangeRate(item.ratePerUsd)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
