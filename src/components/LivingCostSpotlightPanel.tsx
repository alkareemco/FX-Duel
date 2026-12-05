import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COUNTRY_COST_PROFILES } from '../data/countryCostData';
import type { CurrencyCode, LivingStatus } from '../types/fx';
import { formatCurrencyAmount, formatExchangeRate } from '../utils/currencies';
import {
  computeCountryInfographicStats,
  type ComputedCountryProfile,
} from '../utils/livingInfographic';
import { CurrencyFlag } from './CurrencyFlag';

interface LivingCostSpotlightPanelProps {
  usdRates: Record<string, number>;
  holdCurrency: CurrencyCode;
  onSelectTargetCurrency: (code: CurrencyCode) => void;
}

function getStatusDisplay(status: LivingStatus) {
  switch (status) {
    case 'lega':
      return {
        label: 'Lega',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        borderClass: 'border-emerald-600/35 bg-emerald-500/12 dark:border-emerald-500/35 dark:bg-emerald-500/10',
      };
    case 'balanced':
      return {
        label: 'Seimbang',
        textClass: 'text-[#007FA3] dark:text-[#22C3E6]',
        borderClass: 'border-[#007FA3]/35 bg-[#00ADD8]/12 dark:border-[#22C3E6]/35 dark:bg-[#00ADD8]/10',
      };
    case 'tight':
      return {
        label: 'Ketat',
        textClass: 'text-amber-700 dark:text-amber-300',
        borderClass: 'border-amber-600/35 bg-amber-500/12 dark:border-amber-400/35 dark:bg-amber-400/10',
      };
    case 'warning':
      return {
        label: 'Defisit',
        textClass: 'text-rose-700 dark:text-rose-400',
        borderClass: 'border-rose-600/40 bg-rose-500/12 dark:border-rose-500/45 dark:bg-rose-500/10',
      };
  }
}

export function LivingCostSpotlightPanel({
  usdRates,
  holdCurrency,
  onSelectTargetCurrency,
}: LivingCostSpotlightPanelProps) {
  const [countryA, setCountryA] = useState<CurrencyCode>('HKD');
  const [countryB, setCountryB] = useState<CurrencyCode>('IDR');

  const computedMap = useMemo(() => {
    const map: Record<string, ComputedCountryProfile> = {};
    for (const p of COUNTRY_COST_PROFILES) {
      map[p.currencyCode] = computeCountryInfographicStats(p, usdRates, holdCurrency);
    }
    return map;
  }, [usdRates, holdCurrency]);

  const leftProfile = computedMap[countryA] ?? computedMap['HKD'];
  const rightProfile = computedMap[countryB] ?? computedMap['IDR'];

  const renderCard = (
    profile: ComputedCountryProfile,
    selectedCode: CurrencyCode,
    onChangeCode: (c: CurrencyCode) => void,
    labelPrefix: string,
  ) => {
    const st = getStatusDisplay(profile.status);
    const totalOutflow = profile.rentPercent + profile.needsPercent;
    const denom = Math.max(100, totalOutflow);
    const rentW = Math.min(100, (profile.rentPercent / denom) * 100);
    const needsW = Math.min(100 - rentW, (profile.needsPercent / denom) * 100);
    const saveW = Math.max(0, 100 - rentW - needsW);

    return (
      <div className="platinum-inset flex flex-col justify-between rounded-xl p-3.5 sm:p-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-400">
              {labelPrefix}
            </label>
            <div className="flex items-center gap-2">
              <CurrencyFlag code={selectedCode} size="sm" />
              <select
                value={selectedCode}
                onChange={(e) => onChangeCode(e.target.value)}
                aria-label={labelPrefix}
                className="platinum-field rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-[#22C3E6] focus:outline-none"
              >
                {COUNTRY_COST_PROFILES.map((c) => (
                  <option key={c.currencyCode} value={c.currencyCode}>
                    {c.countryName} ({c.currencyCode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CurrencyFlag code={profile.currencyCode} size="lg" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 sm:text-lg">
                  {profile.countryName}
                </h3>
                <p className="text-xs text-slate-600 dark:text-zinc-400">
                  {profile.cityReference}
                </p>
              </div>
            </div>
            <div className="text-right font-mono-tabular">
              <div className="text-xs font-bold text-[#007FA3] dark:text-[#22C3E6]">
                1 {profile.currencyCode} = $
                {formatExchangeRate(profile.usdValuePerLocalUnit)} USD
              </div>
              <div className={`text-[11px] font-semibold ${st.textClass}`}>
                {st.label}
              </div>
            </div>
          </div>

          {/* Allocation Bar */}
          <div className="mt-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-900/15 dark:bg-zinc-800">
              <div
                style={{ width: `${rentW}%` }}
                className="h-full bg-amber-500 dark:bg-amber-400"
              />
              <div
                style={{ width: `${needsW}%` }}
                className="h-full bg-[#008DB8] dark:bg-[#22C3E6]"
              />
              {saveW > 0 && (
                <div
                  style={{ width: `${saveW}%` }}
                  className="h-full bg-emerald-600 dark:bg-emerald-400"
                />
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] font-mono-tabular text-slate-600 dark:text-zinc-400">
              <span>
                <strong className="text-amber-700 dark:text-amber-300">Sewa</strong>{' '}
                {profile.rentPercent.toFixed(0)}%
              </span>
              <span>
                <strong className="text-[#007FA3] dark:text-[#22C3E6]">Harian</strong>{' '}
                {profile.needsPercent.toFixed(0)}%
              </span>
              <span>
                <strong
                  className={
                    profile.isDeficit
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {profile.isDeficit ? 'Defisit' : 'Tabungan'}
                </strong>{' '}
                {profile.savingsPercent.toFixed(0)}%
              </span>
            </div>
          </div>

          {/* Breakdown */}
          <div className="platinum-field mt-3 divide-y divide-slate-900/10 dark:divide-white/10 rounded-lg">
            {[
              {
                label: 'Gaji',
                local: profile.monthlyWageLocal,
                usd: profile.monthlyWageUsd,
                hold: profile.monthlyWageHold,
                cls: 'text-slate-900 dark:text-zinc-100',
              },
              {
                label: 'Sewa',
                local: profile.monthlyRentLocal,
                usd: profile.monthlyRentUsd,
                hold: profile.monthlyRentHold,
                cls: 'text-amber-700 dark:text-amber-300',
              },
              {
                label: 'Harian',
                local: profile.monthlyDailyNeedsLocal,
                usd: profile.monthlyDailyNeedsUsd,
                hold: profile.monthlyDailyNeedsHold,
                cls: 'text-[#007FA3] dark:text-[#22C3E6]',
              },
              {
                label: profile.isDeficit ? 'Defisit' : 'Tabungan',
                local: profile.monthlySavingsLocal,
                usd: profile.monthlySavingsUsd,
                hold: profile.monthlySavingsHold,
                cls: profile.isDeficit
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 px-3 py-1.5"
              >
                <span className="text-xs text-slate-600 dark:text-zinc-400">
                  {row.label}
                </span>
                <div className="text-right font-mono-tabular">
                  <div className={`text-xs font-bold ${row.cls}`}>
                    {formatCurrencyAmount(row.local, profile.currencyCode)}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                    ${formatCurrencyAmount(row.usd, 'USD', { includeCode: false })} USD
                    {holdCurrency.toUpperCase() !== profile.currencyCode &&
                    holdCurrency.toUpperCase() !== 'USD'
                      ? ` (${formatCurrencyAmount(row.hold, holdCurrency, { compact: true })})`
                      : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={`mt-2.5 rounded-lg border p-2.5 ${st.borderClass}`}>
            <div className="flex items-start gap-2">
              {profile.status === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400" />
              ) : profile.status === 'lega' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#007FA3] dark:text-[#22C3E6]" />
              )}
              <div className="text-xs leading-relaxed">
                <div className={`font-bold ${st.textClass}`}>{profile.headline}</div>
                <p className="mt-0.5 text-slate-700 dark:text-zinc-300">
                  {profile.warningOrInsight}
                </p>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectTargetCurrency(profile.currencyCode)}
          className="platinum-field mt-3 w-full rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 transition-colors hover:border-[#007FA3]/70 hover:text-[#007FA3] dark:text-zinc-100 dark:hover:border-[#22C3E6]/70 dark:hover:text-[#22C3E6]"
        >
          Duel {profile.currencyCode}
        </button>
      </div>
    );
  };

  return (
    <section
      aria-labelledby="living-spotlight-heading"
      className="platinum-card rounded-xl p-4 sm:p-5"
    >
      <div className="border-b border-slate-900/12 dark:border-white/10 pb-3">
        <span className="text-xs text-slate-600 dark:text-zinc-400">Biaya Hidup</span>
        <h2
          id="living-spotlight-heading"
          className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100"
        >
          Komparasi Daya Beli & Tabungan
        </h2>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderCard(leftProfile, countryA, setCountryA, 'Negara A')}
        {renderCard(rightProfile, countryB, setCountryB, 'Negara B')}
      </div>
    </section>
  );
}
