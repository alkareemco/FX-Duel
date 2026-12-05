import { ArrowDownRight, ArrowUpRight, Flame } from 'lucide-react';
import type { CurrencyCode, DailyMoversResult } from '../types/fx';
import { formatExchangeRate } from '../utils/currencies';
import { CurrencyFlag } from './CurrencyFlag';
import type { AppTabId } from './FloatingBottomDock';

interface FloatingHotDeskProps {
  movers: DailyMoversResult | null;
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  sourceToTargetRate: number;
  onJumpToTab: (tab: AppTabId) => void;
  onSelectMoverCurrency: (code: CurrencyCode) => void;
}

export function FloatingHotDesk({
  movers,
  sourceCurrency,
  targetCurrency,
  sourceToTargetRate,
  onJumpToTab,
  onSelectMoverCurrency,
}: FloatingHotDeskProps) {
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
            <span className="font-bold text-slate-900 dark:text-zinc-100">Hot</span>
            <div className="flex items-center gap-1.5 font-mono-tabular font-semibold text-slate-800 dark:text-zinc-200">
              <CurrencyFlag code={sourceCurrency} size="sm" />
              <span>1 {sourceCurrency}</span>
              <span className="text-slate-500 dark:text-zinc-500">=</span>
              <CurrencyFlag code={targetCurrency} size="sm" />
              <span className="text-[#007FA3] dark:text-[#22C3E6]">
                {formatExchangeRate(sourceToTargetRate)} {targetCurrency}
              </span>
            </div>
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
