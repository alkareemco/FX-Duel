import { ArrowDownRight, ArrowUpRight, Flame } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CurrencyCode, DailyMoversResult } from '../types/fx';
import { FALLBACK_USD_RATES, formatExchangeRate } from '../utils/currencies';
import { CurrencyFlag } from './CurrencyFlag';
import type { AppTabId } from './FloatingBottomDock';

interface FloatingHotDeskProps {
  movers: DailyMoversResult | null;
  hotUsdRates: Record<string, number>;
  hotUpdatedAt: string | null;
  isRefreshingHot: boolean;
  onJumpToTab: (tab: AppTabId) => void;
  onSelectMoverCurrency: (code: CurrencyCode) => void;
}

const WATCH_CODES: CurrencyCode[] = [
  'CHF',
  'EUR',
  'GBP',
  'JPY',
  'SGD',
  'AUD',
  'IDR',
  'CNY',
  'ZWL',
];

function formatHotClock(iso: string | null): string {
  if (!iso) return 'Live';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Live';
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function FloatingHotDesk({
  movers,
  hotUsdRates,
  hotUpdatedAt,
  isRefreshingHot,
  onJumpToTab,
  onSelectMoverCurrency,
}: FloatingHotDeskProps) {
  const [tickerIndex, setTickerIndex] = useState(0);

  const tickerItems = useMemo(() => {
    const items: Array<{ code: CurrencyCode; ratePerUsd: number; pct?: number }> = [];
    const seen = new Set<string>();

    if (movers) {
      for (const r of movers.topRisers.slice(0, 3)) {
        if (!seen.has(r.code)) {
          seen.add(r.code);
          items.push({
            code: r.code,
            ratePerUsd: hotUsdRates[r.code] ?? r.ratePerUsd,
            pct: r.usdValueChangePercent,
          });
        }
      }
      for (const f of movers.topFallers.slice(0, 3)) {
        if (!seen.has(f.code)) {
          seen.add(f.code);
          items.push({
            code: f.code,
            ratePerUsd: hotUsdRates[f.code] ?? f.ratePerUsd,
            pct: f.usdValueChangePercent,
          });
        }
      }
    }

    for (const code of WATCH_CODES) {
      if (!seen.has(code)) {
        seen.add(code);
        items.push({
          code,
          ratePerUsd: hotUsdRates[code] ?? FALLBACK_USD_RATES[code] ?? 1,
        });
      }
    }

    return items;
  }, [movers, hotUsdRates]);

  useEffect(() => {
    if (tickerItems.length <= 1) return;
    const id = window.setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % tickerItems.length);
    }, 3500);
    return () => window.clearInterval(id);
  }, [tickerItems.length]);

  const activeTicker = tickerItems[tickerIndex % Math.max(1, tickerItems.length)] ?? {
    code: 'CHF',
    ratePerUsd: hotUsdRates['CHF'] ?? 0.88,
  };

  const topFaller = movers?.topFallers[0] ?? null;
  const topRiser = movers?.topRisers[0] ?? null;

  return (
    <section
      aria-label="Floating Hot Desk"
      data-testid="floating-hot-desk"
      className="platinum-foil rounded-xl px-4 py-2"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#00ADD8]/15 text-[#007FA3] dark:text-[#22C3E6]">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-zinc-100">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isRefreshingHot
                    ? 'animate-ping bg-[#00ADD8]'
                    : 'bg-emerald-500'
                }`}
                aria-hidden="true"
              />
              Hot
            </span>
            <button
              type="button"
              data-testid="hot-live-ticker"
              onClick={() => onSelectMoverCurrency(activeTicker.code)}
              title={`Klik untuk Duel ke ${activeTicker.code}`}
              className="flex items-center gap-1.5 font-mono-tabular font-semibold text-slate-800 transition-colors hover:text-[#007FA3] dark:text-zinc-200 dark:hover:text-[#22C3E6]"
            >
              <CurrencyFlag code="USD" size="sm" />
              <span>1 USD</span>
              <span className="text-slate-500 dark:text-zinc-500">=</span>
              <CurrencyFlag code={activeTicker.code} size="sm" />
              <span className="text-[#007FA3] dark:text-[#22C3E6]">
                {formatExchangeRate(activeTicker.ratePerUsd)} {activeTicker.code}
              </span>
              {typeof activeTicker.pct === 'number' && (
                <span
                  className={
                    activeTicker.pct >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {activeTicker.pct >= 0 ? '+' : ''}
                  {activeTicker.pct.toFixed(2)}%
                </span>
              )}
            </button>
            <span
              data-testid="hot-updated-clock"
              className="hidden font-mono-tabular text-[10px] text-slate-500 dark:text-zinc-400 sm:inline"
            >
              {formatHotClock(hotUpdatedAt)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {topFaller && (
            <button
              type="button"
              onClick={() => onSelectMoverCurrency(topFaller.code)}
              className="platinum-inset inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs transition-colors hover:border-rose-500/50"
            >
              <ArrowDownRight className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              <CurrencyFlag code={topFaller.code} size="sm" />
              <span className="font-mono-tabular font-bold text-slate-900 dark:text-zinc-100">
                {topFaller.code}
              </span>
              <span className="font-mono-tabular font-bold text-rose-600 dark:text-rose-400">
                {topFaller.usdValueChangePercent.toFixed(2)}%
              </span>
            </button>
          )}

          {topRiser && (
            <button
              type="button"
              onClick={() => onSelectMoverCurrency(topRiser.code)}
              className="platinum-inset inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs transition-colors hover:border-emerald-600/50"
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <CurrencyFlag code={topRiser.code} size="sm" />
              <span className="font-mono-tabular font-bold text-slate-900 dark:text-zinc-100">
                {topRiser.code}
              </span>
              <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                +{topRiser.usdValueChangePercent.toFixed(2)}%
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onJumpToTab('hot')}
            className="platinum-inset whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-900/30 hover:text-slate-950 dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-zinc-100"
          >
            Semua
          </button>
        </div>
      </div>
    </section>
  );
}
