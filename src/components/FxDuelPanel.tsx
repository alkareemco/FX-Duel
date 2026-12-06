import { ArrowLeftRight, Check, Copy, Database, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BANK_TEMPLATES } from '../data/bankTemplates';
import type {
  CardTierType,
  CurrencyCode,
  DynamicFeeSource,
  FxCalculationResult,
  FxCalculatorInput,
  LiveRateSnapshot,
  MerchantSectorType,
  WisePayInPreference,
} from '../types/fx';
import { resolveCardBenchmark } from '../utils/cardInterchange';
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercent,
  getCurrencyDecimals,
} from '../utils/currencies';
import { calibrateDynamicFeeFromQuotes } from '../utils/fxCalculations';
import { getDynamicDuelNarrative } from '../utils/livingInfographic';
import type { RecentCheckEntry } from '../utils/persistence';
import type { WiseMechanismResult } from '../utils/wiseMechanism';
import { CardInterchangeModal } from './CardInterchangeModal';
import { CurrencyFlag } from './CurrencyFlag';
import { CurrencySearchSelect } from './CurrencySearchSelect';
import { NumericInput } from './NumericInput';

interface FxDuelPanelProps {
  input: FxCalculatorInput;
  activeTemplateId: string | null;
  onSelectTemplate: (templateId: string) => void;
  onUpdateInput: (updater: (prev: FxCalculatorInput) => FxCalculatorInput) => void;
  onSwapCurrencies: () => void;
  result: FxCalculationResult;
  usdRates: Record<string, number>;
  liveSnapshot: LiveRateSnapshot | null;
  isLoadingRate: boolean;
  manualRateEnabled: boolean;
  manualRateValue: number;
  onToggleManualRate: (enabled: boolean) => void;
  onChangeManualRate: (val: number) => void;
  onRefreshRate: () => void;
  copied: boolean;
  onCopySummary: () => void;
  wiseMechanism: WiseMechanismResult | null;
  isLoadingWise: boolean;
  wiseError: string | null;
  recentChecks: RecentCheckEntry[];
  onSelectRecentCheck: (entry: RecentCheckEntry) => void;
}

export function FxDuelPanel({
  input,
  activeTemplateId,
  onSelectTemplate,
  onUpdateInput,
  onSwapCurrencies,
  result,
  usdRates,
  liveSnapshot,
  isLoadingRate,
  manualRateEnabled,
  manualRateValue,
  onToggleManualRate,
  onChangeManualRate,
  onRefreshRate,
  copied,
  onCopySummary,
  wiseMechanism,
  isLoadingWise,
  wiseError,
  recentChecks,
  onSelectRecentCheck,
}: FxDuelPanelProps) {
  const [isInterchangeModalOpen, setIsInterchangeModalOpen] = useState(false);

  const cardTier: CardTierType = input.optionA.cardTier ?? 'credit';
  const merchantSector: MerchantSectorType = input.optionA.merchantSector ?? 'retail';
  const autoInterchange = input.optionA.autoInterchange !== false;

  const cardBenchmark = useMemo(
    () =>
      resolveCardBenchmark(
        input.sourceCurrency,
        input.targetCurrency,
        cardTier,
        merchantSector,
      ),
    [input.sourceCurrency, input.targetCurrency, cardTier, merchantSector],
  );

  const handleApplyCardTier = (nextTier: CardTierType) => {
    onUpdateInput((prev) => {
      const sec = prev.optionA.merchantSector ?? 'retail';
      const bench = resolveCardBenchmark(
        prev.sourceCurrency,
        prev.targetCurrency,
        nextTier,
        sec,
      );
      return {
        ...prev,
        optionA: {
          ...prev.optionA,
          cardTier: nextTier,
          autoInterchange: true,
          cardFxFeePercent: bench.suggestedCardFxPercent,
          networkSpreadPercent: bench.spreadPercent,
        },
      };
    });
  };

  const handleToggleAutoInterchange = () => {
    onUpdateInput((prev) => {
      const currentlyAuto = prev.optionA.autoInterchange !== false;
      if (currentlyAuto) {
        return {
          ...prev,
          optionA: {
            ...prev.optionA,
            autoInterchange: false,
          },
        };
      }
      const tier = prev.optionA.cardTier ?? 'credit';
      const sec = prev.optionA.merchantSector ?? 'retail';
      const bench = resolveCardBenchmark(
        prev.sourceCurrency,
        prev.targetCurrency,
        tier,
        sec,
      );
      return {
        ...prev,
        optionA: {
          ...prev.optionA,
          autoInterchange: true,
          networkSpreadPercent: bench.spreadPercent,
        },
      };
    });
  };

  const handleApplyBenchmarkPatch = (patch: {
    cardTier?: CardTierType;
    sector?: MerchantSectorType;
    overrideSpreadPercent?: number;
    targetCurrency?: CurrencyCode;
  }) => {
    onUpdateInput((prev) => {
      const nextTarget = patch.targetCurrency ?? prev.targetCurrency;
      const nextSource =
        patch.targetCurrency &&
        prev.sourceCurrency.toUpperCase() === patch.targetCurrency.toUpperCase()
          ? patch.targetCurrency.toUpperCase() === 'USD'
            ? 'IDR'
            : 'USD'
          : prev.sourceCurrency;
      const nextTier = patch.cardTier ?? prev.optionA.cardTier ?? 'credit';
      const nextSector = patch.sector ?? prev.optionA.merchantSector ?? 'retail';
      const bench = resolveCardBenchmark(
        nextSource,
        nextTarget,
        nextTier,
        nextSector,
      );

      const useOverride = typeof patch.overrideSpreadPercent === 'number';
      return {
        ...prev,
        sourceCurrency: nextSource,
        targetCurrency: nextTarget,
        optionA: {
          ...prev.optionA,
          cardTier: nextTier,
          merchantSector: nextSector,
          autoInterchange: !useOverride,
          cardFxFeePercent:
            patch.cardTier !== undefined
              ? bench.suggestedCardFxPercent
              : prev.optionA.cardFxFeePercent,
          networkSpreadPercent: useOverride
            ? patch.overrideSpreadPercent!
            : bench.spreadPercent,
        },
      };
    });
  };

  const narrative = useMemo(
    () => getDynamicDuelNarrative(input, result),
    [input, result],
  );

  const feeMode = input.optionB.feeMode ?? 'flat';
  const dynamicSource: DynamicFeeSource =
    input.optionB.dynamicSource ?? 'wise_live';
  const wisePayInGroup: WisePayInPreference =
    input.optionB.wisePayInGroup ?? 'bank';

  const dynamicQuotes = input.optionB.dynamicQuotes ?? {
    spend1Target: Math.max(input.plannedSpendTarget, 1000),
    fee1Source: Math.round(input.optionB.fixedFeeB || 15),
    spend2Target: Math.max(Math.round((input.plannedSpendTarget || 1000) * 0.35), 250),
    fee2Source: Math.max(Math.round((input.optionB.fixedFeeB || 15) * 0.35), 5),
  };

  const handleToggleFeeMode = (nextMode: 'flat' | 'dynamic') => {
    onUpdateInput((prev) => {
      if (nextMode === 'flat') {
        return {
          ...prev,
          optionB: {
            ...prev.optionB,
            feeMode: 'flat',
          },
        };
      }
      const nextDynSource: DynamicFeeSource =
        prev.optionB.dynamicSource ?? 'wise_live';
      const nextPayIn: WisePayInPreference =
        prev.optionB.wisePayInGroup ?? 'bank';
      const existingQuotes = prev.optionB.dynamicQuotes ?? {
        spend1Target: 8000,
        fee1Source: 34.17,
        spend2Target: 2627,
        fee2Source: 16.53,
      };
      if (nextDynSource === 'manual_quotes') {
        const cal = calibrateDynamicFeeFromQuotes(
          existingQuotes.spend1Target,
          existingQuotes.fee1Source,
          existingQuotes.spend2Target,
          existingQuotes.fee2Source,
          prev.sourceToTargetRate,
        );
        return {
          ...prev,
          optionB: {
            ...prev.optionB,
            feeMode: 'dynamic',
            dynamicSource: nextDynSource,
            wisePayInGroup: nextPayIn,
            dynamicQuotes: existingQuotes,
            fixedFeeB: cal.fixedFeeB,
            convertSpreadPercent: cal.convertSpreadPercent,
          },
        };
      }
      return {
        ...prev,
        optionB: {
          ...prev.optionB,
          feeMode: 'dynamic',
          dynamicSource: nextDynSource,
          wisePayInGroup: nextPayIn,
          dynamicQuotes: existingQuotes,
        },
      };
    });
  };

  const handleChangeDynamicSource = (nextSource: DynamicFeeSource) => {
    onUpdateInput((prev) => {
      if (nextSource === 'wise_live') {
        return {
          ...prev,
          optionB: {
            ...prev.optionB,
            feeMode: 'dynamic',
            dynamicSource: 'wise_live',
            wisePayInGroup: prev.optionB.wisePayInGroup ?? 'bank',
          },
        };
      }
      const quotes = prev.optionB.dynamicQuotes ?? {
        spend1Target: 8000,
        fee1Source: 44,
        spend2Target: 2627,
        fee2Source: 15,
      };
      const cal = calibrateDynamicFeeFromQuotes(
        quotes.spend1Target,
        quotes.fee1Source,
        quotes.spend2Target,
        quotes.fee2Source,
        prev.sourceToTargetRate,
      );
      return {
        ...prev,
        optionB: {
          ...prev.optionB,
          feeMode: 'dynamic',
          dynamicSource: 'manual_quotes',
          dynamicQuotes: quotes,
          fixedFeeB: cal.fixedFeeB,
          convertSpreadPercent: cal.convertSpreadPercent,
        },
      };
    });
  };

  const handleChangeWisePayIn = (nextGroup: WisePayInPreference) => {
    onUpdateInput((prev) => ({
      ...prev,
      optionB: {
        ...prev.optionB,
        feeMode: 'dynamic',
        dynamicSource: 'wise_live',
        wisePayInGroup: nextGroup,
      },
    }));
  };

  const handleUpdateDynamicQuote = (
    patch: Partial<{
      spend1Target: number;
      fee1Source: number;
      spend2Target: number;
      fee2Source: number;
    }>,
  ) => {
    onUpdateInput((prev) => {
      const nextQuotes = {
        spend1Target: patch.spend1Target ?? dynamicQuotes.spend1Target,
        fee1Source: patch.fee1Source ?? dynamicQuotes.fee1Source,
        spend2Target: patch.spend2Target ?? dynamicQuotes.spend2Target,
        fee2Source: patch.fee2Source ?? dynamicQuotes.fee2Source,
      };
      const cal = calibrateDynamicFeeFromQuotes(
        nextQuotes.spend1Target,
        nextQuotes.fee1Source,
        nextQuotes.spend2Target,
        nextQuotes.fee2Source,
        prev.sourceToTargetRate,
      );
      return {
        ...prev,
        optionB: {
          ...prev.optionB,
          feeMode: 'dynamic',
          dynamicSource: 'manual_quotes',
          dynamicQuotes: nextQuotes,
          fixedFeeB: cal.fixedFeeB,
          convertSpreadPercent: cal.convertSpreadPercent,
        },
      };
    });
  };

  const sliderMax = Math.max(Math.round(narrative.maxTrackTarget), 100);
  const sliderStep = useMemo(() => {
    const decimals = getCurrencyDecimals(input.targetCurrency);
    if (decimals === 0) {
      if (sliderMax >= 1_000_000) return 10000;
      if (sliderMax >= 100_000) return 1000;
      return 100;
    }
    if (sliderMax >= 20_000) return 100;
    if (sliderMax >= 3_000) return 25;
    return 10;
  }, [input.targetCurrency, sliderMax]);

  const maxFeeForBar = Math.max(
    result.simulation.optionA.totalFeeSource,
    result.simulation.optionB.totalFeeSource,
    1,
  );
  const feeAPctBar = Math.min(
    100,
    (result.simulation.optionA.totalFeeSource / maxFeeForBar) * 100,
  );
  const feeBPctBar = Math.min(
    100,
    (result.simulation.optionB.totalFeeSource / maxFeeForBar) * 100,
  );

  const winnerAccentText =
    narrative.winnerSide === 'B'
      ? 'text-emerald-700 dark:text-emerald-400'
      : narrative.winnerSide === 'A'
        ? 'text-[#007FA3] dark:text-[#22C3E6]'
        : 'text-slate-700 dark:text-zinc-200';

  const activeTrackFillClass =
    narrative.winnerSide === 'B'
      ? 'bg-emerald-600 dark:bg-emerald-400'
      : narrative.winnerSide === 'A'
        ? 'bg-[#008DB8] dark:bg-[#22C3E6]'
        : 'bg-slate-500 dark:bg-zinc-400';

  return (
    <section
      id="fx-duel-section"
      aria-labelledby="fx-duel-heading"
      className="platinum-card rounded-xl p-3.5 sm:p-4"
    >
      {/* Compact Header */}
      <div className="flex flex-col gap-2 border-b border-slate-900/12 dark:border-white/10 pb-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2
            id="fx-duel-heading"
            className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100 sm:text-lg"
          >
            FX Duel
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-400">
            <span>{liveSnapshot?.providerLabel ?? 'Kurs Pasar'}</span>
            {liveSnapshot?.dateString && (
              <span className="font-mono-tabular text-slate-500 dark:text-zinc-500">
                {liveSnapshot.dateString}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="platinum-inset flex flex-wrap items-center gap-2 rounded-lg px-2.5 py-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-slate-900 dark:text-zinc-100">
              <CurrencyFlag code={input.targetCurrency} size="sm" />
              1 {input.targetCurrency} = {formatExchangeRate(result.targetToSourceRate)}{' '}
              {input.sourceCurrency}
            </span>
            <span className="hidden text-slate-400 dark:text-zinc-600 sm:inline" aria-hidden="true">
              —
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-slate-700 dark:text-zinc-300">
              <CurrencyFlag code={input.sourceCurrency} size="sm" />
              1 {input.sourceCurrency} = {formatExchangeRate(result.sourceToTargetRate)}{' '}
              {input.targetCurrency}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefreshRate}
            disabled={isLoadingRate}
            className="platinum-inset inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-900/30 disabled:opacity-60 dark:text-zinc-200 dark:hover:border-white/25"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingRate ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isLoadingRate ? 'Memuat' : 'Refresh'}
          </button>

          <button
            type="button"
            onClick={onCopySummary}
            className="platinum-inset inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-900/30 dark:text-zinc-200 dark:hover:border-white/25"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Salin
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bank Preset Strip + Recent Check Memory */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {BANK_TEMPLATES.map((tpl) => {
            const isActive = activeTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplate(tpl.id)}
                title={tpl.description}
                className={`whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-[#007FA3]/70 bg-[#00ADD8]/15 text-[#006988] dark:border-[#22C3E6]/70 dark:bg-[#00ADD8]/15 dark:text-[#5CE1FF]'
                    : 'platinum-inset text-slate-700 hover:border-slate-900/30 hover:text-slate-950 dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-zinc-100'
                }`}
              >
                {tpl.title}
              </button>
            );
          })}
        </div>

        {recentChecks.length > 0 && (
          <div
            data-testid="recent-checks-bar"
            className="flex flex-wrap items-center gap-1"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Terakhir
            </span>
            {recentChecks.slice(0, 3).map((item, idx) => {
              const isCurrent =
                item.sourceCurrency === input.sourceCurrency.toUpperCase() &&
                item.targetCurrency === input.targetCurrency.toUpperCase() &&
                item.feeMode === (input.optionB.feeMode ?? 'flat');
              const compactSpend =
                item.plannedSpendTarget >= 1_000_000
                  ? `${Number((item.plannedSpendTarget / 1_000_000).toFixed(1))}M`
                  : item.plannedSpendTarget >= 1000
                    ? `${Number((item.plannedSpendTarget / 1000).toFixed(1))}K`
                    : `${Math.round(item.plannedSpendTarget)}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`recent-check-${idx}`}
                  onClick={() => onSelectRecentCheck(item)}
                  title={`Lanjutkan cek ${item.sourceCurrency} ke ${item.targetCurrency} (${item.plannedSpendTarget.toLocaleString('en-US')} ${item.targetCurrency})`}
                  className={`font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    isCurrent
                      ? 'border-emerald-600/60 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/50 dark:text-emerald-300'
                      : 'platinum-field text-slate-700 hover:border-[#007FA3]/50 hover:text-[#007FA3] dark:text-zinc-300 dark:hover:border-[#22C3E6]/50 dark:hover:text-[#22C3E6]'
                  }`}
                >
                  <span>
                    {item.sourceCurrency}→{item.targetCurrency}
                  </span>
                  <span className="text-slate-500 dark:text-zinc-400">
                    {compactSpend}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Currency Pair + Manual Rate Row */}
      <div className="mt-2 grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <CurrencySearchSelect
            id="source-currency-select"
            label="Asal"
            value={input.sourceCurrency}
            onChange={(code: CurrencyCode) =>
              onUpdateInput((prev) => {
                const isAuto = prev.optionA.autoInterchange !== false;
                const bench = isAuto
                  ? resolveCardBenchmark(
                      code,
                      prev.targetCurrency,
                      prev.optionA.cardTier ?? 'credit',
                      prev.optionA.merchantSector ?? 'retail',
                    )
                  : null;
                return {
                  ...prev,
                  sourceCurrency: code,
                  optionA: bench
                    ? { ...prev.optionA, networkSpreadPercent: bench.spreadPercent }
                    : prev.optionA,
                };
              })
            }
            usdRates={usdRates}
          />
        </div>

        <div className="flex justify-center md:col-span-1">
          <button
            type="button"
            onClick={onSwapCurrencies}
            aria-label="Tukar mata uang"
            className="platinum-inset flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition-colors hover:border-[#007FA3]/60 hover:text-[#007FA3] dark:text-zinc-300 dark:hover:border-[#22C3E6]/60 dark:hover:text-[#22C3E6]"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="md:col-span-4">
          <CurrencySearchSelect
            id="target-currency-select"
            label="Tujuan"
            value={input.targetCurrency}
            onChange={(code: CurrencyCode) =>
              onUpdateInput((prev) => {
                const isAuto = prev.optionA.autoInterchange !== false;
                const bench = isAuto
                  ? resolveCardBenchmark(
                      prev.sourceCurrency,
                      code,
                      prev.optionA.cardTier ?? 'credit',
                      prev.optionA.merchantSector ?? 'retail',
                    )
                  : null;
                return {
                  ...prev,
                  targetCurrency: code,
                  optionA: bench
                    ? { ...prev.optionA, networkSpreadPercent: bench.spreadPercent }
                    : prev.optionA,
                };
              })
            }
            usdRates={usdRates}
          />
        </div>

        <div className="md:col-span-3">
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="manual-rate-input"
              className="text-xs font-medium text-slate-600 dark:text-zinc-400"
            >
              Kurs
            </label>
            <button
              type="button"
              onClick={() => onToggleManualRate(!manualRateEnabled)}
              className={`text-[11px] font-semibold transition-colors ${
                manualRateEnabled
                  ? 'text-[#007FA3] dark:text-[#22C3E6]'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {manualRateEnabled ? 'Manual' : 'Override'}
            </button>
          </div>
          <NumericInput
            id="manual-rate-input"
            step={0.001}
            min={0.000001}
            disabled={!manualRateEnabled}
            value={
              manualRateEnabled
                ? manualRateValue
                : Number(input.sourceToTargetRate.toPrecision(6))
            }
            onChangeValue={onChangeManualRate}
            className="platinum-inset font-mono-tabular w-full rounded-lg px-3 py-2 text-sm text-slate-900 disabled:opacity-55 dark:text-zinc-100 focus:border-[#007FA3] dark:focus:border-[#22C3E6] focus:outline-none"
          />
        </div>
      </div>

      {/* Compact Side-by-Side Platinum Fee Cards */}
      <div className="mt-2 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        {/* Option A: Direct Card (Auto KC Fed 2026 + Crawled Data + Customizable) */}
        <div className="platinum-inset rounded-lg p-2.5 sm:p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#007FA3] dark:text-[#22C3E6]">
                  Opsi A
                </span>
                <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100 sm:text-sm">
                  Direct Card
                </h3>
              </div>

              <div className="platinum-field inline-flex rounded-md p-0.5 text-[11px]">
                {(
                  [
                    { id: 'debit', label: 'Debit' },
                    { id: 'credit', label: 'Kredit' },
                    { id: 'premium', label: 'Prem' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`card-tier-${t.id}`}
                    onClick={() => handleApplyCardTier(t.id)}
                    className={`rounded px-1.5 py-0.5 font-semibold transition-colors ${
                      cardTier === t.id && autoInterchange
                        ? 'bg-[#008DB8] text-white dark:bg-[#22C3E6]/25 dark:text-[#5CE1FF]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-testid="card-auto-toggle"
                onClick={handleToggleAutoInterchange}
                title={
                  autoInterchange
                    ? 'Spread otomatis mengikuti data KC Fed 2026 & sumber resmi (klik untuk Kustom)'
                    : 'Klik untuk sinkronkan ulang Spread ke benchmark KC Fed 2026'
                }
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  autoInterchange
                    ? 'border-[#007FA3]/60 bg-[#00ADD8]/15 text-[#006988] dark:border-[#22C3E6]/60 dark:text-[#5CE1FF]'
                    : 'platinum-field text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {autoInterchange ? 'Auto' : 'Kustom'}
              </button>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-slate-600 dark:text-zinc-400">Efektif</div>
              <div className="font-mono-tabular text-sm font-bold text-[#007FA3] dark:text-[#22C3E6]">
                {formatPercent(result.rAPercent)}
              </div>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2">
            <div>
              <label
                htmlFor="card-fx-fee-input"
                className="mb-0.5 block text-[11px] text-slate-600 dark:text-zinc-400"
              >
                Card FX (%)
              </label>
              <NumericInput
                id="card-fx-fee-input"
                data-testid="card-fx-fee-input"
                step={0.05}
                min={0}
                value={input.optionA.cardFxFeePercent}
                onChangeValue={(val) =>
                  onUpdateInput((prev) => ({
                    ...prev,
                    optionA: {
                      ...prev.optionA,
                      cardFxFeePercent: val,
                      autoInterchange: false,
                    },
                  }))
                }
                className="platinum-field font-mono-tabular w-full rounded-md px-2.5 py-1 text-xs text-slate-900 dark:text-zinc-100 focus:border-[#007FA3] dark:focus:border-[#22C3E6] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="network-spread-input"
                className="mb-0.5 block text-[11px] text-slate-600 dark:text-zinc-400"
              >
                Spread (%)
              </label>
              <NumericInput
                id="network-spread-input"
                data-testid="network-spread-input"
                step={0.05}
                min={0}
                value={input.optionA.networkSpreadPercent}
                onChangeValue={(val) =>
                  onUpdateInput((prev) => ({
                    ...prev,
                    optionA: {
                      ...prev.optionA,
                      networkSpreadPercent: val,
                      autoInterchange: false,
                    },
                  }))
                }
                className="platinum-field font-mono-tabular w-full rounded-md px-2.5 py-1 text-xs text-slate-900 dark:text-zinc-100 focus:border-[#007FA3] dark:focus:border-[#22C3E6] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="fixed-fee-a-input"
                className="mb-0.5 block text-[11px] text-slate-600 dark:text-zinc-400"
              >
                Fixed ({input.sourceCurrency})
              </label>
              <NumericInput
                id="fixed-fee-a-input"
                step={1}
                min={0}
                value={input.optionA.fixedFeeA}
                onChangeValue={(val) =>
                  onUpdateInput((prev) => ({
                    ...prev,
                    optionA: {
                      ...prev.optionA,
                      fixedFeeA: val,
                      autoInterchange: false,
                    },
                  }))
                }
                className="platinum-field font-mono-tabular w-full rounded-md px-2.5 py-1 text-xs text-slate-900 dark:text-zinc-100 focus:border-[#007FA3] dark:focus:border-[#22C3E6] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-900/10 pt-1.5 dark:border-white/10">
            <button
              type="button"
              data-testid="open-interchange-modal"
              onClick={() => setIsInterchangeModalOpen(true)}
              className="inline-flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold text-[#007FA3] transition-colors hover:underline dark:text-[#22C3E6]"
            >
              <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {cardBenchmark.isDirectCountryMatch ? 'KC Fed 2026' : 'Visa APAC'}{' '}
                {input.targetCurrency} {formatPercent(cardBenchmark.spreadPercent)}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={input.optionA.weekendMarkupEnabled}
              onClick={() =>
                onUpdateInput((prev) => ({
                  ...prev,
                  optionA: {
                    ...prev.optionA,
                    weekendMarkupEnabled: !prev.optionA.weekendMarkupEnabled,
                  },
                }))
              }
              className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                input.optionA.weekendMarkupEnabled
                  ? 'border-[#007FA3]/70 bg-[#00ADD8]/15 text-[#006988] dark:border-[#22C3E6]/70 dark:bg-[#00ADD8]/15 dark:text-[#5CE1FF]'
                  : 'platinum-field text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {input.optionA.weekendMarkupEnabled ? 'Weekend +0.50%' : 'Weekday'}
            </button>
          </div>
        </div>

        {/* Option B: Pre-Convert (Flat SWIFT OR Dynamic Tiered Wise Quotes) */}
        <div className="platinum-inset rounded-lg p-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  Opsi B
                </span>
                <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100 sm:text-sm">
                  Pre-Convert
                </h3>
              </div>

              <div className="platinum-field inline-flex rounded-md p-0.5 text-[11px]">
                <button
                  type="button"
                  data-testid="fee-mode-flat"
                  onClick={() => handleToggleFeeMode('flat')}
                  className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                    feeMode === 'flat'
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Tetap
                </button>
                <button
                  type="button"
                  data-testid="fee-mode-dynamic"
                  onClick={() => handleToggleFeeMode('dynamic')}
                  className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                    feeMode === 'dynamic'
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Dinamis
                </button>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-slate-600 dark:text-zinc-400">Efektif</div>
              <div className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {formatPercent(result.simulation.optionB.effectiveMarkupPercent)}
              </div>
            </div>
          </div>

          {feeMode === 'flat' ? (
            <>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="fixed-fee-b-input"
                    className="mb-0.5 block text-[11px] font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Fixed ({input.sourceCurrency})
                  </label>
                  <NumericInput
                    id="fixed-fee-b-input"
                    data-testid="fixed-fee-b-input"
                    step={1}
                    min={0}
                    value={input.optionB.fixedFeeB}
                    onChangeValue={(val) =>
                      onUpdateInput((prev) => ({
                        ...prev,
                        optionB: { ...prev.optionB, fixedFeeB: val },
                      }))
                    }
                    className="platinum-field font-mono-tabular w-full rounded-md px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="convert-spread-b-input"
                    className="mb-0.5 block text-[11px] font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Spread (%)
                  </label>
                  <NumericInput
                    id="convert-spread-b-input"
                    data-testid="convert-spread-b-input"
                    step={0.05}
                    min={0}
                    value={input.optionB.convertSpreadPercent}
                    onChangeValue={(val) =>
                      onUpdateInput((prev) => ({
                        ...prev,
                        optionB: { ...prev.optionB, convertSpreadPercent: val },
                      }))
                    }
                    className="platinum-field font-mono-tabular w-full rounded-md px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 dark:border-white/10 pt-1.5 text-[11px] text-slate-600 dark:text-zinc-400">
                <span>Cepat</span>
                <div className="flex flex-wrap gap-1.5">
                  {[0, 50, 185, 50000].map((presetFixed) => (
                    <button
                      key={presetFixed}
                      type="button"
                      onClick={() =>
                        onUpdateInput((prev) => ({
                          ...prev,
                          optionB: { ...prev.optionB, fixedFeeB: presetFixed },
                        }))
                      }
                      className={`font-mono-tabular rounded border px-2 py-0.5 text-[11px] transition-colors ${
                        input.optionB.fixedFeeB === presetFixed
                          ? 'border-emerald-600/70 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/70 dark:text-emerald-300'
                          : 'platinum-field text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      {presetFixed === 0 ? '0' : presetFixed.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                <div className="platinum-field inline-flex rounded-md p-0.5 text-[11px]">
                  <button
                    type="button"
                    data-testid="dynamic-source-wise"
                    onClick={() => handleChangeDynamicSource('wise_live')}
                    className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                      dynamicSource === 'wise_live'
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    Wise Live
                  </button>
                  <button
                    type="button"
                    data-testid="dynamic-source-manual"
                    onClick={() => handleChangeDynamicSource('manual_quotes')}
                    className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                      dynamicSource === 'manual_quotes'
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    2-Titik
                  </button>
                </div>

                {dynamicSource === 'wise_live' && (
                  <div className="platinum-field inline-flex rounded-md p-0.5 text-[11px]">
                    <button
                      type="button"
                      data-testid="wise-payin-bank"
                      onClick={() => handleChangeWisePayIn('bank')}
                      className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                        wisePayInGroup === 'bank'
                          ? 'bg-slate-800 text-white dark:bg-zinc-200 dark:text-zinc-950'
                          : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      Bank
                    </button>
                    <button
                      type="button"
                      data-testid="wise-payin-card"
                      disabled={Boolean(
                        wiseMechanism &&
                          wiseMechanism.supported &&
                          !wiseMechanism.hasCardAlternative,
                      )}
                      onClick={() => handleChangeWisePayIn('card')}
                      className={`rounded px-2 py-0.5 font-semibold transition-colors disabled:opacity-40 ${
                        wisePayInGroup === 'card'
                          ? 'bg-slate-800 text-white dark:bg-zinc-200 dark:text-zinc-950'
                          : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      Kartu
                    </button>
                  </div>
                )}
              </div>

              {dynamicSource === 'wise_live' ? (
                (() => {
                  const matchedWise =
                    wiseMechanism &&
                    wiseMechanism.sourceCurrency === input.sourceCurrency.toUpperCase() &&
                    wiseMechanism.targetCurrency === input.targetCurrency.toUpperCase() &&
                    wiseMechanism.payInGroup === wisePayInGroup
                      ? wiseMechanism
                      : null;

                  return (
                    <>
                      {!isLoadingWise &&
                      ((matchedWise && !matchedWise.supported) || wiseError) ? (
                        <div
                          data-testid="wise-unsupported-notice"
                          className="platinum-field mt-1.5 flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300"
                        >
                          <span className="truncate">
                            {matchedWise?.errorMessage ||
                              wiseError ||
                              'Koridor belum didukung Wise.'}
                          </span>
                          {wisePayInGroup === 'card' ? (
                            <button
                              type="button"
                              onClick={() => handleChangeWisePayIn('bank')}
                              className="shrink-0 font-bold underline hover:opacity-80"
                            >
                              Pakai Bank
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleChangeDynamicSource('manual_quotes')}
                              className="shrink-0 font-bold underline hover:opacity-80"
                            >
                              Pakai 2-Titik
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="mt-1.5 grid grid-cols-2 gap-2">
                          <div className="platinum-field rounded-md px-2.5 py-1">
                            <div className="text-[10px] text-slate-600 dark:text-zinc-400">
                              Fixed Dasar ({input.sourceCurrency})
                            </div>
                            <div
                              data-testid="wise-fixed-value"
                              className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-zinc-100"
                            >
                              {isLoadingWise && !matchedWise
                                ? '...'
                                : formatCurrencyAmount(
                                    input.optionB.fixedFeeB,
                                    input.sourceCurrency,
                                  )}
                            </div>
                          </div>
                          <div className="platinum-field rounded-md px-2.5 py-1">
                            <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-zinc-400">
                              <span>Spread Variabel</span>
                              {matchedWise?.volumeDiscountActive && (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  Diskon Vol
                                </span>
                              )}
                            </div>
                            <div
                              data-testid="wise-spread-value"
                              className="font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-400"
                            >
                              {isLoadingWise && !matchedWise
                                ? '...'
                                : formatPercent(result.rBPercent)}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-900/10 pt-1.5 text-[11px] dark:border-white/10">
                        <span className="truncate text-slate-600 dark:text-zinc-400">
                          {isLoadingWise
                            ? 'Menghitung kurva Wise...'
                            : matchedWise?.supported
                              ? `${matchedWise.payInLabel}${
                                  matchedWise.estimatedDelivery
                                    ? ` · ${matchedWise.estimatedDelivery}`
                                    : ''
                                }`
                              : 'Kurva dinamis Wise'}
                        </span>
                        <span
                          data-testid="dynamic-calibrated-formula"
                          className="shrink-0 font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400"
                        >
                          {matchedWise?.supported
                            ? `Quote ${formatCurrencyAmount(
                                matchedWise.activeQuoteTotalFeeSource,
                                input.sourceCurrency,
                              )}`
                            : isLoadingWise
                              ? 'Memuat...'
                              : `${formatCurrencyAmount(
                                  input.optionB.fixedFeeB,
                                  input.sourceCurrency,
                                )} + ${formatPercent(result.rBPercent)}`}
                        </span>
                      </div>
                    </>
                  );
                })()
              ) : (
                <>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    <div>
                      <label
                        htmlFor="quote1-spend-input"
                        className="mb-0.5 block truncate text-[10px] text-slate-600 dark:text-zinc-400"
                      >
                        Kirim 1 ({input.targetCurrency})
                      </label>
                      <NumericInput
                        id="quote1-spend-input"
                        data-testid="quote1-spend-input"
                        min={0}
                        step={100}
                        value={dynamicQuotes.spend1Target}
                        onChangeValue={(val) =>
                          handleUpdateDynamicQuote({ spend1Target: val })
                        }
                        className="platinum-field font-mono-tabular w-full rounded-md px-2 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="quote1-fee-input"
                        className="mb-0.5 block truncate text-[10px] text-slate-600 dark:text-zinc-400"
                      >
                        Fee 1 ({input.sourceCurrency})
                      </label>
                      <NumericInput
                        id="quote1-fee-input"
                        data-testid="quote1-fee-input"
                        min={0}
                        step={1}
                        value={dynamicQuotes.fee1Source}
                        onChangeValue={(val) =>
                          handleUpdateDynamicQuote({ fee1Source: val })
                        }
                        className="platinum-field font-mono-tabular w-full rounded-md px-2 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="quote2-spend-input"
                        className="mb-0.5 block truncate text-[10px] text-slate-600 dark:text-zinc-400"
                      >
                        Kirim 2 ({input.targetCurrency})
                      </label>
                      <NumericInput
                        id="quote2-spend-input"
                        data-testid="quote2-spend-input"
                        min={0}
                        step={100}
                        value={dynamicQuotes.spend2Target}
                        onChangeValue={(val) =>
                          handleUpdateDynamicQuote({ spend2Target: val })
                        }
                        className="platinum-field font-mono-tabular w-full rounded-md px-2 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="quote2-fee-input"
                        className="mb-0.5 block truncate text-[10px] text-slate-600 dark:text-zinc-400"
                      >
                        Fee 2 ({input.sourceCurrency})
                      </label>
                      <NumericInput
                        id="quote2-fee-input"
                        data-testid="quote2-fee-input"
                        min={0}
                        step={1}
                        value={dynamicQuotes.fee2Source}
                        onChangeValue={(val) =>
                          handleUpdateDynamicQuote({ fee2Source: val })
                        }
                        className="platinum-field font-mono-tabular w-full rounded-md px-2 py-1 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-emerald-600 dark:focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between border-t border-slate-900/10 pt-1.5 text-[11px] dark:border-white/10">
                    <span className="text-slate-600 dark:text-zinc-400">
                      Kalibrasi Asli
                    </span>
                    <span
                      data-testid="dynamic-calibrated-formula"
                      className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400"
                    >
                      {formatCurrencyAmount(
                        input.optionB.fixedFeeB,
                        input.sourceCurrency,
                      )}{' '}
                      + {formatPercent(result.rBPercent)}
                    </span>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* DRAG SPEND + MOVING BREAKEVEN TRACK + OPTIMIZER INSIGHT */}
      <div className="mt-2 border-t border-slate-900/12 dark:border-white/10 pt-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="spend-slider"
                className="text-xs font-bold text-slate-900 dark:text-zinc-100 sm:text-sm"
              >
                Belanja ({input.targetCurrency})
              </label>
              <span className="font-mono-tabular text-xs text-slate-600 dark:text-zinc-400">
                ≈{' '}
                {formatCurrencyAmount(
                  result.simulation.optionA.principalSource,
                  input.sourceCurrency,
                )}
              </span>
            </div>

            <input
              id="spend-slider"
              data-testid="spend-slider"
              type="range"
              min={0}
              max={sliderMax}
              step={sliderStep}
              value={Math.min(input.plannedSpendTarget, sliderMax)}
              onChange={(e) => {
                const nextVal = Math.max(0, Number(e.target.value) || 0);
                onUpdateInput((prev) => ({ ...prev, plannedSpendTarget: nextVal }));
              }}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-900/15 dark:bg-zinc-800 accent-[#008DB8] dark:accent-[#22C3E6]"
            />
          </div>

          <div className="sm:w-40">
            <label
              htmlFor="spend-input"
              className="mb-0.5 block text-[11px] text-slate-600 dark:text-zinc-400"
            >
              Nominal ({input.targetCurrency})
            </label>
            <NumericInput
              id="spend-input"
              data-testid="spend-input"
              min={0}
              step={sliderStep}
              value={input.plannedSpendTarget}
              onChangeValue={(val) =>
                onUpdateInput((prev) => ({ ...prev, plannedSpendTarget: val }))
              }
              className="platinum-inset font-mono-tabular w-full rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-zinc-100 focus:border-[#007FA3] dark:focus:border-[#22C3E6] focus:outline-none"
            />
          </div>
        </div>

        {/* MOVING BREAKEVEN TRACK */}
        <div
          data-testid="breakeven-track"
          className="platinum-inset mt-2 rounded-xl px-3.5 py-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800 dark:text-zinc-200">
              Titik Impas
            </span>
            <span className="font-mono-tabular font-medium text-slate-700 dark:text-zinc-300">
              {narrative.distanceLabel}
            </span>
          </div>

          <div className="relative mt-2 mb-1 h-7">
            <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-slate-900/15 dark:bg-zinc-800">
              <div
                data-testid="breakeven-track-fill"
                className={`h-full transition-all duration-150 ${activeTrackFillClass}`}
                style={{ width: `${narrative.spendPercentOnTrack}%` }}
              />
            </div>

            {narrative.breakevenPercentOnTrack !== null && (
              <div
                data-testid="breakeven-marker"
                style={{ left: `${narrative.breakevenPercentOnTrack}%` }}
                className="absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center"
              >
                <span className="whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white dark:bg-zinc-100 dark:text-zinc-950 shadow">
                  {formatCurrencyAmount(
                    result.breakevenTarget,
                    input.targetCurrency,
                    { compact: true },
                  )}
                </span>
                <div className="h-3.5 w-0.5 bg-slate-900 dark:bg-white" />
              </div>
            )}

            <div
              data-testid="spend-needle"
              style={{ left: `${narrative.spendPercentOnTrack}%` }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            >
              <div
                className={`h-4 w-4 rounded-full border-2 border-[#e4e9f0] dark:border-[#0b0d12] shadow-md ${activeTrackFillClass}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-600 dark:text-zinc-400">
            <span>0 {input.targetCurrency}</span>
            <span>
              Impas:{' '}
              {Number.isFinite(result.breakevenTarget)
                ? `${formatCurrencyAmount(result.breakevenTarget, input.targetCurrency)} (${formatCurrencyAmount(result.breakevenSource, input.sourceCurrency)})`
                : 'Tidak pernah impas'}
            </span>
            <span>
              {formatCurrencyAmount(sliderMax, input.targetCurrency, {
                compact: true,
              })}
            </span>
          </div>

          {/* Option A vs Option B Compact Fee Meters */}
          <div className="mt-1.5 grid grid-cols-1 gap-3 border-t border-slate-900/10 dark:border-white/10 pt-1.5 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#007FA3] dark:text-[#22C3E6]">
                  Direct Card{' '}
                  <span className="font-mono-tabular text-slate-600 dark:text-zinc-400">
                    ({formatExchangeRate(result.simulation.optionA.effectiveTargetToSourceRate)})
                  </span>
                </span>
                <span className="font-mono-tabular font-bold text-slate-900 dark:text-zinc-100">
                  {formatCurrencyAmount(
                    result.simulation.optionA.totalFeeSource,
                    input.sourceCurrency,
                  )}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/15 dark:bg-zinc-800">
                <div
                  className="h-full bg-[#008DB8] dark:bg-[#22C3E6] transition-all duration-150"
                  style={{ width: `${feeAPctBar}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  Pre-Convert{' '}
                  <span className="font-mono-tabular text-slate-600 dark:text-zinc-400">
                    ({formatExchangeRate(result.simulation.optionB.effectiveTargetToSourceRate)})
                  </span>
                </span>
                <span className="font-mono-tabular font-bold text-slate-900 dark:text-zinc-100">
                  {formatCurrencyAmount(
                    result.simulation.optionB.totalFeeSource,
                    input.sourceCurrency,
                  )}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/15 dark:bg-zinc-800">
                <div
                  className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-150"
                  style={{ width: `${feeBPctBar}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ADAPTIVE EXPLANATION + FEE OPTIMIZER BOX */}
        <div
          data-testid="dynamic-narrative-box"
          className="platinum-inset mt-2 rounded-xl px-3.5 py-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-bold ${winnerAccentText}`}>
              {narrative.badgeLabel}
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {narrative.headline}
            </h3>
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
            {narrative.explanation}
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 border-t border-slate-900/10 dark:border-white/10 pt-1 text-[11px] leading-relaxed text-slate-700 dark:text-zinc-300">
            <span className="font-bold text-[#007FA3] dark:text-[#22C3E6]">
              Strategi Hemat:
            </span>
            <span data-testid="optimizer-tip">{narrative.optimizerTip}</span>
          </div>
        </div>
      </div>

      <CardInterchangeModal
        isOpen={isInterchangeModalOpen}
        onClose={() => setIsInterchangeModalOpen(false)}
        sourceCurrency={input.sourceCurrency}
        targetCurrency={input.targetCurrency}
        benchmark={cardBenchmark}
        activeTier={cardTier}
        activeSector={merchantSector}
        onApplyBenchmark={handleApplyBenchmarkPatch}
      />
    </section>
  );
}
