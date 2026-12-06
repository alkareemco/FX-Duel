import { useCallback, useEffect, useMemo, useState } from 'react';
import { CountryTierRanking } from './components/CountryTierRanking';
import {
  FloatingBottomDock,
  type AppTabId,
} from './components/FloatingBottomDock';
import { FloatingHotDesk } from './components/FloatingHotDesk';
import { FxDuelPanel } from './components/FxDuelPanel';
import { LiveMoversPanel } from './components/LiveMoversPanel';
import { LivingCostSpotlightPanel } from './components/LivingCostSpotlightPanel';
import { SpendMatrixPanel } from './components/SpendMatrixPanel';
import { BANK_TEMPLATES } from './data/bankTemplates';
import {
  fetchAllUsdRates,
  fetchDailyFxMovers,
  fetchLiveExchangeRate,
} from './services/fxRateService';
import { fetchWiseMechanism } from './services/wiseService';
import type {
  CurrencyCode,
  DailyMoversResult,
  FxCalculatorInput,
  LiveRateSnapshot,
} from './types/fx';
import { resolveCardBenchmark } from './utils/cardInterchange';
import {
  FALLBACK_USD_RATES,
  getCrossRateFallback,
} from './utils/currencies';
import {
  buildClipboardSummary,
  calculateFxBreakeven,
  calibrateDynamicFeeFromQuotes,
} from './utils/fxCalculations';
import {
  loadSavedAppState,
  pushRecentCheck,
  saveAppState,
  type PersistedAppState,
  type RecentCheckEntry,
} from './utils/persistence';
import type { WiseMechanismResult } from './utils/wiseMechanism';

const DEFAULT_TEMPLATE = BANK_TEMPLATES[0];

function buildInitialInput(): FxCalculatorInput {
  const initialBenchmark = resolveCardBenchmark(
    DEFAULT_TEMPLATE.sourceCurrency,
    DEFAULT_TEMPLATE.targetCurrency,
    'credit',
    'retail',
  );
  return {
    sourceCurrency: DEFAULT_TEMPLATE.sourceCurrency,
    targetCurrency: DEFAULT_TEMPLATE.targetCurrency,
    sourceToTargetRate: getCrossRateFallback(
      DEFAULT_TEMPLATE.sourceCurrency,
      DEFAULT_TEMPLATE.targetCurrency,
    ),
    optionA: {
      ...DEFAULT_TEMPLATE.optionA,
      networkSpreadPercent: initialBenchmark.spreadPercent,
      cardTier: 'credit',
      merchantSector: 'retail',
      autoInterchange: true,
    },
    optionB: { ...DEFAULT_TEMPLATE.optionB },
    plannedSpendTarget: DEFAULT_TEMPLATE.defaultPlannedSpendTarget,
    numTransactions: 1,
  };
}

export default function App() {
  const [initialSaved] = useState<PersistedAppState>(() =>
    loadSavedAppState(buildInitialInput(), DEFAULT_TEMPLATE),
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(initialSaved.theme);
  const [activeTab, setActiveTab] = useState<AppTabId>(initialSaved.activeTab);
  const [input, setInput] = useState<FxCalculatorInput>(initialSaved.input);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(
    initialSaved.activeTemplateId,
  );
  const [usdRates, setUsdRates] = useState<Record<string, number>>(FALLBACK_USD_RATES);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveRateSnapshot | null>(null);
  const [isLoadingRate, setIsLoadingRate] = useState<boolean>(false);
  const [rateRefreshTick, setRateRefreshTick] = useState<number>(0);

  const [manualRateEnabled, setManualRateEnabled] = useState<boolean>(
    initialSaved.manualRateEnabled,
  );
  const [manualRateValue, setManualRateValue] = useState<number>(
    initialSaved.manualRateValue,
  );
  const [recentChecks, setRecentChecks] = useState<RecentCheckEntry[]>(
    initialSaved.recentChecks,
  );

  const [movers, setMovers] = useState<DailyMoversResult | null>(null);
  const [hotUsdRates, setHotUsdRates] =
    useState<Record<string, number>>(FALLBACK_USD_RATES);
  const [hotLastUpdated, setHotLastUpdated] = useState<string | null>(null);
  const [hotAutoRefresh, setHotAutoRefresh] = useState<boolean>(true);
  const [isLoadingMovers, setIsLoadingMovers] = useState<boolean>(true);
  const [isRefreshingHot, setIsRefreshingHot] = useState<boolean>(false);
  const [moversRefreshTick, setMoversRefreshTick] = useState<number>(0);

  const [wiseMechanism, setWiseMechanism] = useState<WiseMechanismResult | null>(null);
  const [isLoadingWise, setIsLoadingWise] = useState<boolean>(false);
  const [wiseError, setWiseError] = useState<string | null>(null);

  const [copied, setCopied] = useState<boolean>(false);

  // Sync <html class="dark"> cleanly for Platinum Dark / Light switch
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Persist user preferences, active corridor, and recent check history
  useEffect(() => {
    saveAppState({
      version: 1,
      theme,
      activeTab,
      activeTemplateId,
      manualRateEnabled,
      manualRateValue,
      input,
      recentChecks,
    });
  }, [
    theme,
    activeTab,
    activeTemplateId,
    manualRateEnabled,
    manualRateValue,
    input,
    recentChecks,
  ]);

  // Fetch all 156 world currency rates vs USD for Duel/Tier/Hidup
  useEffect(() => {
    let cancelled = false;
    fetchAllUsdRates({ forceRefresh: rateRefreshTick > 0 })
      .then((snap) => {
        if (!cancelled) {
          setUsdRates(snap.rates);
          setHotUsdRates(snap.rates);
          setHotLastUpdated((prev) => prev ?? snap.fetchedAt);
        }
      })
      .catch(() => {
        // fallback already initialized
      });
    return () => {
      cancelled = true;
    };
  }, [rateRefreshTick]);

  // Fetch live pair mid-market rate whenever source/target changes in Duel
  useEffect(() => {
    let cancelled = false;
    setIsLoadingRate(true);

    fetchLiveExchangeRate(input.sourceCurrency, input.targetCurrency, {
      forceRefresh: rateRefreshTick > 0,
    })
      .then((snap) => {
        if (cancelled) return;
        setLiveSnapshot(snap);
        setIsLoadingRate(false);
        if (!manualRateEnabled) {
          setInput((prev) => ({
            ...prev,
            sourceToTargetRate: snap.sourceToTargetRate,
          }));
          setManualRateValue(Number(snap.sourceToTargetRate.toPrecision(6)));
        }
      })
      .catch(() => {
        if (cancelled) return;
        setIsLoadingRate(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    input.sourceCurrency,
    input.targetCurrency,
    rateRefreshTick,
    manualRateEnabled,
  ]);

  // Independent real-time Hot refresh loop (never touches Duel calculator state)
  useEffect(() => {
    let cancelled = false;

    const runHotRefresh = (forceRefresh: boolean, isInitial: boolean) => {
      if (isInitial) {
        setIsLoadingMovers(true);
      } else {
        setIsRefreshingHot(true);
      }

      Promise.all([
        fetchDailyFxMovers({ forceRefresh }),
        fetchAllUsdRates({ forceRefresh }),
      ])
        .then(([moversRes, usdSnap]) => {
          if (cancelled) return;
          if (moversRes) {
            setMovers(moversRes);
          }
          setHotUsdRates(usdSnap.rates);
          setHotLastUpdated(new Date().toISOString());
          setIsLoadingMovers(false);
          setIsRefreshingHot(false);
        })
        .catch(() => {
          if (cancelled) return;
          setIsLoadingMovers(false);
          setIsRefreshingHot(false);
        });
    };

    runHotRefresh(moversRefreshTick > 0, movers === null);

    if (!hotAutoRefresh) {
      return () => {
        cancelled = true;
      };
    }

    const intervalId = window.setInterval(() => {
      runHotRefresh(true, false);
    }, 15_000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [moversRefreshTick, hotAutoRefresh]);

  const isWiseLiveActive =
    input.optionB.feeMode === 'dynamic' &&
    input.optionB.dynamicSource !== 'manual_quotes';
  const activeWisePayIn = input.optionB.wisePayInGroup ?? 'bank';

  // Auto-fetch Wise's live 3-point curve whenever Dinamis (Wise Live) is active
  useEffect(() => {
    if (!isWiseLiveActive) return;

    const src = input.sourceCurrency.toUpperCase();
    const tgt = input.targetCurrency.toUpperCase();
    if (src === tgt) return;

    const controller = new AbortController();
    const targetAmt =
      input.plannedSpendTarget > 0 ? input.plannedSpendTarget : 1000;
    const approxSourcePerUsd = usdRates[src] ?? 1;
    const approxTargetPerUsd = usdRates[tgt] ?? 1;

    const corridorChanged =
      !wiseMechanism ||
      wiseMechanism.sourceCurrency !== src ||
      wiseMechanism.targetCurrency !== tgt ||
      wiseMechanism.payInGroup !== activeWisePayIn;

    if (corridorChanged) {
      setWiseMechanism(null);
    }
    setIsLoadingWise(true);
    setWiseError(null);

    const delayMs = corridorChanged ? 0 : 180;
    const timer = window.setTimeout(() => {
      fetchWiseMechanism({
        sourceCurrency: src,
        targetCurrency: tgt,
        targetAmount: targetAmt,
        approxSourcePerUsd,
        approxTargetPerUsd,
        payInGroup: activeWisePayIn,
        signal: controller.signal,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          setWiseMechanism(res);
          setIsLoadingWise(false);
          if (!res.supported && res.errorMessage) {
            setWiseError(res.errorMessage);
          }
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setIsLoadingWise(false);
          setWiseError(
            err instanceof Error ? err.message : 'Gagal memuat kurva Wise.',
          );
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    isWiseLiveActive,
    input.sourceCurrency,
    input.targetCurrency,
    input.plannedSpendTarget,
    activeWisePayIn,
    usdRates,
  ]);

  const effectiveInput: FxCalculatorInput = useMemo(() => {
    const activeRate =
      manualRateEnabled && Number.isFinite(manualRateValue) && manualRateValue > 0
        ? manualRateValue
        : input.sourceToTargetRate;

    let optionB = input.optionB;
    if (optionB.feeMode === 'dynamic') {
      if (optionB.dynamicSource === 'manual_quotes' && optionB.dynamicQuotes) {
        const cal = calibrateDynamicFeeFromQuotes(
          optionB.dynamicQuotes.spend1Target,
          optionB.dynamicQuotes.fee1Source,
          optionB.dynamicQuotes.spend2Target,
          optionB.dynamicQuotes.fee2Source,
          activeRate,
        );
        optionB = {
          ...optionB,
          fixedFeeB: cal.fixedFeeB,
          convertSpreadPercent: cal.convertSpreadPercent,
        };
      } else if (
        wiseMechanism &&
        wiseMechanism.supported &&
        wiseMechanism.sourceCurrency === input.sourceCurrency.toUpperCase() &&
        wiseMechanism.targetCurrency === input.targetCurrency.toUpperCase() &&
        wiseMechanism.payInGroup === (optionB.wisePayInGroup ?? 'bank')
      ) {
        optionB = {
          ...optionB,
          fixedFeeB: wiseMechanism.fixedFeeB,
          convertSpreadPercent: wiseMechanism.convertSpreadPercent,
        };
      }
    }

    return {
      ...input,
      sourceToTargetRate: activeRate,
      optionB,
    };
  }, [input, manualRateEnabled, manualRateValue, wiseMechanism]);

  const result = useMemo(
    () => calculateFxBreakeven(effectiveInput),
    [effectiveInput],
  );

  // Remember recent checks automatically as user explores corridors/amounts in Duel
  useEffect(() => {
    if (activeTab !== 'duel') return;
    if (
      input.sourceCurrency.toUpperCase() === input.targetCurrency.toUpperCase()
    ) {
      return;
    }
    const feeMode = effectiveInput.optionB.feeMode ?? 'flat';
    const timer = window.setTimeout(() => {
      setRecentChecks((prev) =>
        pushRecentCheck(prev, {
          sourceCurrency: input.sourceCurrency,
          targetCurrency: input.targetCurrency,
          plannedSpendTarget: input.plannedSpendTarget,
          feeMode,
          winner: result.simulation.winner,
          savingsSource: result.simulation.savingsSource,
        }),
      );
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    activeTab,
    input.sourceCurrency,
    input.targetCurrency,
    input.plannedSpendTarget,
    effectiveInput.optionB.feeMode,
    result.simulation.winner,
    result.simulation.savingsSource,
  ]);

  const handleSelectTemplate = useCallback(
    (templateId: string) => {
      const tpl = BANK_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      setActiveTemplateId(tpl.id);
      setManualRateEnabled(false);
      const nextRate = getCrossRateFallback(
        tpl.sourceCurrency,
        tpl.targetCurrency,
        usdRates,
      );
      setInput((prev) => ({
        ...prev,
        sourceCurrency: tpl.sourceCurrency,
        targetCurrency: tpl.targetCurrency,
        sourceToTargetRate: nextRate,
        optionA: {
          ...tpl.optionA,
          cardTier: tpl.optionA.cardFxFeePercent === 0 ? 'debit' : 'credit',
          merchantSector: 'retail',
          autoInterchange: false,
        },
        optionB: {
          ...tpl.optionB,
          dynamicQuotes: tpl.optionB.dynamicQuotes
            ? { ...tpl.optionB.dynamicQuotes }
            : undefined,
        },
        plannedSpendTarget: tpl.defaultPlannedSpendTarget,
      }));
    },
    [usdRates],
  );

  const handleUpdateInput = useCallback(
    (updater: (prev: FxCalculatorInput) => FxCalculatorInput) => {
      setActiveTemplateId(null);
      setInput(updater);
    },
    [],
  );

  const handleSwapCurrencies = useCallback(() => {
    setActiveTemplateId(null);
    setManualRateEnabled(false);
    setInput((prev) => {
      const nextSource = prev.targetCurrency;
      const nextTarget = prev.sourceCurrency;
      const nextRate = getCrossRateFallback(nextSource, nextTarget, usdRates);
      const isAuto = prev.optionA.autoInterchange !== false;
      const tier = prev.optionA.cardTier ?? 'credit';
      const sector = prev.optionA.merchantSector ?? 'retail';
      const bench = isAuto
        ? resolveCardBenchmark(nextSource, nextTarget, tier, sector)
        : null;
      return {
        ...prev,
        sourceCurrency: nextSource,
        targetCurrency: nextTarget,
        sourceToTargetRate: nextRate,
        optionA: bench
          ? { ...prev.optionA, networkSpreadPercent: bench.spreadPercent }
          : prev.optionA,
      };
    });
  }, [usdRates]);

  const handleSelectTargetFromMarket = useCallback(
    (code: CurrencyCode) => {
      const upper = code.toUpperCase();
      setActiveTemplateId(null);
      setManualRateEnabled(false);
      setInput((prev) => {
        const nextSource =
          prev.sourceCurrency.toUpperCase() === upper
            ? upper === 'USD'
              ? 'IDR'
              : 'USD'
            : prev.sourceCurrency;
        const nextRate = getCrossRateFallback(nextSource, upper, usdRates);
        const suggestedSpend =
          upper === 'IDR' || upper === 'VND'
            ? 2500000
            : upper === 'JPY' || upper === 'KRW'
              ? 150000
              : 1500;
        const isAuto = prev.optionA.autoInterchange !== false;
        const tier = prev.optionA.cardTier ?? 'credit';
        const sector = prev.optionA.merchantSector ?? 'retail';
        const bench = isAuto
          ? resolveCardBenchmark(nextSource, upper, tier, sector)
          : null;
        return {
          ...prev,
          sourceCurrency: nextSource,
          targetCurrency: upper,
          sourceToTargetRate: nextRate,
          plannedSpendTarget: suggestedSpend,
          optionA: bench
            ? { ...prev.optionA, networkSpreadPercent: bench.spreadPercent }
            : prev.optionA,
        };
      });
      setActiveTab('duel');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [usdRates],
  );

  const handleSwitchTab = useCallback((tab: AppTabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectRecentCheck = useCallback(
    (entry: RecentCheckEntry) => {
      const src = entry.sourceCurrency.toUpperCase();
      const tgt = entry.targetCurrency.toUpperCase();
      setActiveTemplateId(null);
      setManualRateEnabled(false);
      const nextRate = getCrossRateFallback(src, tgt, usdRates);
      setInput((prev) => {
        const isAuto = prev.optionA.autoInterchange !== false;
        const tier = prev.optionA.cardTier ?? 'credit';
        const sector = prev.optionA.merchantSector ?? 'retail';
        const bench = isAuto
          ? resolveCardBenchmark(src, tgt, tier, sector)
          : null;
        return {
          ...prev,
          sourceCurrency: src,
          targetCurrency: tgt,
          sourceToTargetRate: nextRate,
          plannedSpendTarget: entry.plannedSpendTarget,
          optionA: bench
            ? { ...prev.optionA, networkSpreadPercent: bench.spreadPercent }
            : prev.optionA,
          optionB: {
            ...prev.optionB,
            feeMode: entry.feeMode,
          },
        };
      });
      setActiveTab('duel');
    },
    [usdRates],
  );

  const handleCopySummary = useCallback(async () => {
    const provider = manualRateEnabled
      ? 'Manual Rate Override'
      : liveSnapshot?.providerLabel ?? 'Live Mid-Market Rate';
    const text = buildClipboardSummary(effectiveInput, result, provider);

    let success = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        success = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }, [effectiveInput, result, manualRateEnabled, liveSnapshot]);

  const navTabs: { id: AppTabId; label: string }[] = [
    { id: 'duel', label: 'Duel' },
    { id: 'hot', label: 'Hot' },
    { id: 'belanja', label: 'Skala' },
    { id: 'tier', label: 'Tier' },
    { id: 'living', label: 'Hidup' },
  ];

  const isLightMode = theme === 'light';

  return (
    <div className="min-h-screen bg-[#cfd6e0] pb-24 text-slate-900 transition-colors dark:bg-[#090b0f] dark:text-zinc-100">
      {/* Compact Top Bar */}
      <header className="border-b border-slate-900/12 bg-[#d7dde6] transition-colors dark:border-white/10 dark:bg-[#0d1016]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <button
            type="button"
            onClick={() => handleSwitchTab('duel')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-left text-sm font-extrabold tracking-tight text-slate-900 dark:text-zinc-100 sm:text-base"
          >
            <span
              className="h-2 w-2 rounded-sm bg-[#008DB8] dark:bg-[#22C3E6]"
              aria-hidden="true"
            />
            <span>FX Duel</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600 dark:text-zinc-400">
            {navTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSwitchTab(t.id)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === t.id
                    ? 'text-[#007FA3] dark:text-[#22C3E6]'
                    : 'hover:text-slate-950 dark:hover:text-zinc-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Iconless Platinum Mode Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={isLightMode}
              aria-label="Mode Platinum"
              data-testid="theme-switch"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors ${
                isLightMode
                  ? 'border-slate-900/20 bg-gradient-to-r from-[#bfc8d6] to-[#e4e9f2]'
                  : 'border-white/15 bg-[#1b2029]'
              }`}
            >
              <span
                className={`block h-4.5 w-4.5 rounded-full shadow-sm transition-transform ${
                  isLightMode
                    ? 'translate-x-5 bg-slate-800'
                    : 'translate-x-0 bg-zinc-200'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                handleSelectTemplate(DEFAULT_TEMPLATE.id);
                handleSwitchTab('duel');
              }}
              className="platinum-inset whitespace-nowrap shrink-0 rounded-lg px-3 py-1 text-xs font-semibold text-slate-800 transition-colors hover:border-[#007FA3]/60 hover:text-[#007FA3] dark:text-zinc-200 dark:hover:border-[#22C3E6]/60 dark:hover:text-[#22C3E6]"
            >
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-2.5 px-4 pt-2.5 sm:px-6">
        {/* Front Floating Hot Desk */}
        <FloatingHotDesk
          movers={movers}
          hotUsdRates={hotUsdRates}
          hotUpdatedAt={hotLastUpdated}
          isRefreshingHot={isRefreshingHot}
          onJumpToTab={handleSwitchTab}
          onSelectMoverCurrency={handleSelectTargetFromMarket}
        />

        {/* Active View */}
        {activeTab === 'duel' && (
          <FxDuelPanel
            input={effectiveInput}
            activeTemplateId={activeTemplateId}
            onSelectTemplate={handleSelectTemplate}
            onUpdateInput={handleUpdateInput}
            onSwapCurrencies={handleSwapCurrencies}
            result={result}
            usdRates={usdRates}
            liveSnapshot={liveSnapshot}
            isLoadingRate={isLoadingRate}
            manualRateEnabled={manualRateEnabled}
            manualRateValue={manualRateValue}
            onToggleManualRate={(enabled) => {
              setManualRateEnabled(enabled);
              if (enabled) {
                setManualRateValue(
                  Number(input.sourceToTargetRate.toPrecision(6)),
                );
              }
            }}
            onChangeManualRate={setManualRateValue}
            onRefreshRate={() => setRateRefreshTick((t) => t + 1)}
            copied={copied}
            onCopySummary={handleCopySummary}
            wiseMechanism={wiseMechanism}
            isLoadingWise={isLoadingWise}
            wiseError={wiseError}
            recentChecks={recentChecks}
            onSelectRecentCheck={handleSelectRecentCheck}
          />
        )}

        {activeTab === 'hot' && (
          <LiveMoversPanel
            movers={movers}
            isLoading={isLoadingMovers}
            autoRefresh={hotAutoRefresh}
            lastUpdatedAt={hotLastUpdated}
            onToggleAutoRefresh={() => setHotAutoRefresh((prev) => !prev)}
            onRefresh={() => setMoversRefreshTick((t) => t + 1)}
            onSelectTargetCurrency={handleSelectTargetFromMarket}
          />
        )}

        {activeTab === 'belanja' && (
          <SpendMatrixPanel
            input={effectiveInput}
            result={result}
            activeTemplateId={activeTemplateId}
            onSelectTemplateAndDuel={(tplId) => {
              handleSelectTemplate(tplId);
              handleSwitchTab('duel');
            }}
            onSetSpendTarget={(spendTarget) => {
              setInput((prev) => ({ ...prev, plannedSpendTarget: spendTarget }));
              handleSwitchTab('duel');
            }}
          />
        )}

        {activeTab === 'tier' && (
          <CountryTierRanking
            usdRates={usdRates}
            holdCurrency={effectiveInput.sourceCurrency}
            onSelectTargetCurrency={handleSelectTargetFromMarket}
          />
        )}

        {activeTab === 'living' && (
          <LivingCostSpotlightPanel
            usdRates={usdRates}
            holdCurrency={effectiveInput.sourceCurrency}
            onSelectTargetCurrency={handleSelectTargetFromMarket}
          />
        )}
      </main>

      {/* Floating Bottom Dock */}
      <FloatingBottomDock activeTab={activeTab} onSelectTab={handleSwitchTab} />
    </div>
  );
}
