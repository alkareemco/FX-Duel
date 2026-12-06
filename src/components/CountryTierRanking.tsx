import { AlertTriangle, CheckCircle2, Info, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COUNTRY_COST_PROFILES } from '../data/countryCostData';
import type { CurrencyCode, LivingStatus } from '../types/fx';
import { formatCurrencyAmount, formatExchangeRate } from '../utils/currencies';
import {
  computeCountryInfographicStats,
  sortCountryProfiles,
  type ComputedCountryProfile,
  type CountryTierSortMode,
} from '../utils/livingInfographic';
import { CurrencyFlag } from './CurrencyFlag';

interface CountryTierRankingProps {
  usdRates: Record<string, number>;
  holdCurrency: CurrencyCode;
  onSelectTargetCurrency: (code: CurrencyCode) => void;
}

function getStatusMeta(status: LivingStatus): {
  label: string;
  textClass: string;
  surfaceClass: string;
} {
  switch (status) {
    case 'lega':
      return {
        label: 'Lega',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        surfaceClass: 'border-emerald-600/35 bg-emerald-500/12 dark:border-emerald-500/35 dark:bg-emerald-500/10',
      };
    case 'balanced':
      return {
        label: 'Seimbang',
        textClass: 'text-[#007FA3] dark:text-[#22C3E6]',
        surfaceClass: 'border-[#007FA3]/35 bg-[#00ADD8]/12 dark:border-[#22C3E6]/35 dark:bg-[#00ADD8]/10',
      };
    case 'tight':
      return {
        label: 'Ketat',
        textClass: 'text-amber-700 dark:text-amber-300',
        surfaceClass: 'border-amber-600/35 bg-amber-500/12 dark:border-amber-400/35 dark:bg-amber-400/10',
      };
    case 'warning':
      return {
        label: 'Defisit',
        textClass: 'text-rose-700 dark:text-rose-400',
        surfaceClass: 'border-rose-600/40 bg-rose-500/12 dark:border-rose-500/45 dark:bg-rose-500/10',
      };
  }
}

export function CountryTierRanking({
  usdRates,
  holdCurrency,
  onSelectTargetCurrency,
}: CountryTierRankingProps) {
  const [sortMode, setSortMode] = useState<CountryTierSortMode>('usd_strength');
  const [selectedCode, setSelectedCode] = useState<CurrencyCode>('HKD');
  const [query, setQuery] = useState<string>('');

  const computedList = useMemo(() => {
    const items = COUNTRY_COST_PROFILES.map((profile) =>
      computeCountryInfographicStats(profile, usdRates, holdCurrency),
    );
    return sortCountryProfiles(items, sortMode);
  }, [usdRates, holdCurrency, sortMode]);

  const rankedList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return computedList
      .map((item, idx) => ({ item, rank: idx + 1 }))
      .filter(({ item }) => {
        if (!q) return true;
        return (
          item.currencyCode.toLowerCase().includes(q) ||
          item.countryName.toLowerCase().includes(q) ||
          item.cityReference.toLowerCase().includes(q)
        );
      });
  }, [computedList, query]);

  const selectedProfile: ComputedCountryProfile = useMemo(() => {
    return (
      computedList.find((c) => c.currencyCode === selectedCode) ?? computedList[0]
    );
  }, [computedList, selectedCode]);

  const selectedStatus = getStatusMeta(selectedProfile.status);

  const totalOutflowPct = selectedProfile.rentPercent + selectedProfile.needsPercent;
  const barDenominator = Math.max(100, totalOutflowPct);
  const rentWidthPct = Math.min(100, (selectedProfile.rentPercent / barDenominator) * 100);
  const needsWidthPct = Math.min(
    100 - rentWidthPct,
    (selectedProfile.needsPercent / barDenominator) * 100,
  );
  const savingsWidthPct = Math.max(0, 100 - rentWidthPct - needsWidthPct);

  return (
    <section
      aria-labelledby="tier-ranking-heading"
      className="platinum-card rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-col gap-2 border-b border-slate-900/12 dark:border-white/10 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="text-xs text-slate-600 dark:text-zinc-400">
            Kurs Dunia · {COUNTRY_COST_PROFILES.length} Negara
          </span>
          <h2
            id="tier-ranking-heading"
            className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100 sm:text-xl"
          >
            Tier Mata Uang & Biaya Hidup
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="platinum-inset flex items-center gap-1.5 rounded-lg px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
            <input
              type="text"
              data-testid="tier-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari negara / ZWL..."
              aria-label="Cari negara di Tier"
              className="w-36 bg-transparent text-xs text-slate-900 placeholder-slate-500 dark:text-zinc-100 dark:placeholder-zinc-500 focus:outline-none sm:w-44"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="platinum-inset inline-flex rounded-lg p-1">
            <button
              type="button"
              onClick={() => setSortMode('usd_strength')}
              className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                sortMode === 'usd_strength'
                  ? 'bg-slate-900/12 text-[#007FA3] dark:bg-white/10 dark:text-[#22C3E6]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Kurs Terkuat
            </button>
            <button
              type="button"
              onClick={() => setSortMode('savings_headroom')}
              className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                sortMode === 'savings_headroom'
                  ? 'bg-slate-900/12 text-emerald-700 dark:bg-white/10 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Paling Lega
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Tier List Table */}
        <div className="xl:col-span-7">
          <div className="platinum-inset max-h-[480px] overflow-auto rounded-lg">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#d7dde6] dark:bg-[#131720]">
                <tr className="border-b border-slate-900/12 dark:border-white/10 text-[11px] text-slate-600 dark:text-zinc-400">
                  <th className="px-3 py-2 font-medium">Tier</th>
                  <th className="px-3 py-2 font-medium">Negara</th>
                  <th className="px-3 py-2 text-right font-medium">USD</th>
                  <th className="px-3 py-2 text-right font-medium">Sewa</th>
                  <th className="px-3 py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/10 dark:divide-white/5">
                {rankedList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-xs text-slate-500 dark:text-zinc-400"
                    >
                      Tidak ada negara cocok untuk "{query}".
                    </td>
                  </tr>
                ) : (
                  rankedList.map(({ item, rank }) => {
                    const isSelected = item.currencyCode === selectedProfile.currencyCode;
                    const meta = getStatusMeta(item.status);
                    return (
                      <tr
                        key={item.currencyCode}
                        onClick={() => setSelectedCode(item.currencyCode)}
                        data-testid={`country-row-${item.currencyCode}`}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#00ADD8]/15 text-slate-950 dark:bg-[#00ADD8]/12 dark:text-zinc-100'
                            : 'text-slate-800 hover:bg-slate-900/5 dark:text-zinc-300 dark:hover:bg-white/5'
                        }`}
                      >
                        <td className="px-3 py-1.5 font-mono-tabular font-bold text-slate-500 dark:text-zinc-400">
                          #{rank}
                        </td>
                        <td className="px-3 py-1.5">
                          <div className="flex items-center gap-2.5">
                            <CurrencyFlag code={item.currencyCode} size="sm" />
                            <span className="font-mono-tabular font-bold text-slate-900 dark:text-zinc-100">
                              {item.currencyCode}
                            </span>
                            <span className="font-medium text-slate-800 dark:text-zinc-200">
                              {item.countryName}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono-tabular text-slate-800 dark:text-zinc-200">
                          ${formatExchangeRate(item.usdValuePerLocalUnit)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono-tabular">
                          <span
                            className={
                              item.rentPercent > 65
                                ? 'font-semibold text-rose-700 dark:text-rose-400'
                                : 'text-slate-700 dark:text-zinc-300'
                            }
                          >
                            {item.rentPercent.toFixed(0)}%
                          </span>
                        </td>
                        <td className={`px-3 py-1.5 text-right font-semibold ${meta.textClass}`}>
                          {meta.label}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Country Living Cost & Savings Infographic */}
        <div
          data-testid="country-infographic-card"
          className="platinum-inset xl:col-span-5 flex flex-col justify-between rounded-xl p-4"
        >
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <CurrencyFlag
                  code={selectedProfile.currencyCode}
                  size="lg"
                  className="mt-1"
                />
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
                    <span className="font-mono-tabular font-bold text-slate-800 dark:text-zinc-200">
                      {selectedProfile.currencyCode}
                    </span>
                    <span>{selectedProfile.cityReference}</span>
                  </div>
                  <h3 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-zinc-100">
                    {selectedProfile.countryName}
                  </h3>
                </div>
              </div>

              <div className="text-right font-mono-tabular">
                <div className="text-[11px] text-slate-600 dark:text-zinc-400">Kurs</div>
                <div className="text-sm font-bold text-[#007FA3] dark:text-[#22C3E6]">
                  1 {selectedProfile.currencyCode} = $
                  {formatExchangeRate(selectedProfile.usdValuePerLocalUnit)} USD
                </div>
                <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                  1 USD = {formatExchangeRate(selectedProfile.ratePerUsd)}{' '}
                  {selectedProfile.currencyCode}
                </div>
              </div>
            </div>

            {/* Monthly Wage Stacked Allocation Bar */}
            <div className="mt-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-zinc-400">
                  Alokasi {selectedProfile.wageLabel}
                </span>
                <span className={`font-semibold ${selectedStatus.textClass}`}>
                  {selectedStatus.label}
                </span>
              </div>

              <div className="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-900/15 dark:bg-zinc-800">
                <div
                  title={`Sewa: ${selectedProfile.rentPercent.toFixed(0)}%`}
                  style={{ width: `${rentWidthPct}%` }}
                  className="h-full bg-amber-500 dark:bg-amber-400 transition-all duration-200"
                />
                <div
                  title={`Harian: ${selectedProfile.needsPercent.toFixed(0)}%`}
                  style={{ width: `${needsWidthPct}%` }}
                  className="h-full bg-[#008DB8] dark:bg-[#22C3E6] transition-all duration-200"
                />
                {savingsWidthPct > 0 && (
                  <div
                    title={`Tabungan: ${selectedProfile.savingsPercent.toFixed(0)}%`}
                    style={{ width: `${savingsWidthPct}%` }}
                    className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-200"
                  />
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-zinc-400">
                <span>
                  <strong className="text-amber-700 dark:text-amber-300">Sewa</strong>{' '}
                  {selectedProfile.rentPercent.toFixed(0)}%
                </span>
                <span>
                  <strong className="text-[#007FA3] dark:text-[#22C3E6]">Harian</strong>{' '}
                  {selectedProfile.needsPercent.toFixed(0)}%
                </span>
                <span>
                  <strong
                    className={
                      selectedProfile.isDeficit
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {selectedProfile.isDeficit ? 'Defisit' : 'Tabungan'}
                  </strong>{' '}
                  {selectedProfile.savingsPercent.toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Numeric Breakdown */}
            <div className="platinum-field mt-3.5 divide-y divide-slate-900/10 dark:divide-white/10 rounded-lg">
              {[
                {
                  label: 'Gaji',
                  localVal: selectedProfile.monthlyWageLocal,
                  usdVal: selectedProfile.monthlyWageUsd,
                  holdVal: selectedProfile.monthlyWageHold,
                  accent: 'text-slate-900 dark:text-zinc-100',
                },
                {
                  label: 'Sewa',
                  localVal: selectedProfile.monthlyRentLocal,
                  usdVal: selectedProfile.monthlyRentUsd,
                  holdVal: selectedProfile.monthlyRentHold,
                  accent: 'text-amber-700 dark:text-amber-300',
                },
                {
                  label: 'Harian',
                  localVal: selectedProfile.monthlyDailyNeedsLocal,
                  usdVal: selectedProfile.monthlyDailyNeedsUsd,
                  holdVal: selectedProfile.monthlyDailyNeedsHold,
                  accent: 'text-[#007FA3] dark:text-[#22C3E6]',
                },
                {
                  label: selectedProfile.isDeficit ? 'Defisit' : 'Tabungan',
                  localVal: selectedProfile.monthlySavingsLocal,
                  usdVal: selectedProfile.monthlySavingsUsd,
                  holdVal: selectedProfile.monthlySavingsHold,
                  accent: selectedProfile.isDeficit
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <span className="text-xs text-slate-600 dark:text-zinc-400">
                    {row.label}
                  </span>
                  <div className="text-right font-mono-tabular">
                    <div className={`text-xs font-bold ${row.accent}`}>
                      {formatCurrencyAmount(row.localVal, selectedProfile.currencyCode)}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      ${formatCurrencyAmount(row.usdVal, 'USD', { includeCode: false })} USD
                      {holdCurrency.toUpperCase() !== selectedProfile.currencyCode &&
                      holdCurrency.toUpperCase() !== 'USD'
                        ? ` (${formatCurrencyAmount(row.holdVal, holdCurrency, { compact: true })})`
                        : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Callout */}
            <div
              className={`mt-3 rounded-lg border p-3 ${selectedStatus.surfaceClass}`}
            >
              <div className="flex items-start gap-2.5">
                {selectedProfile.status === 'warning' ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400"
                    aria-hidden="true"
                  />
                ) : selectedProfile.status === 'lega' ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#007FA3] dark:text-[#22C3E6]"
                    aria-hidden="true"
                  />
                )}
                <div className="text-xs leading-relaxed">
                  <div className={`font-bold ${selectedStatus.textClass}`}>
                    {selectedProfile.headline}
                  </div>
                  <p className="mt-0.5 text-slate-700 dark:text-zinc-300">
                    {selectedProfile.warningOrInsight}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTargetCurrency(selectedProfile.currencyCode)}
            className="platinum-field mt-3 w-full rounded-lg px-4 py-2 text-xs font-bold text-slate-900 transition-colors hover:border-[#007FA3]/70 hover:text-[#007FA3] dark:text-zinc-100 dark:hover:border-[#22C3E6]/70 dark:hover:text-[#22C3E6]"
          >
            Duel {holdCurrency} → {selectedProfile.currencyCode}
          </button>
        </div>
      </div>
    </section>
  );
}
