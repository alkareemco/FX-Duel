import type {
  CountryCostProfile,
  CurrencyCode,
  FxCalculationResult,
  FxCalculatorInput,
  WinnerSide,
} from '../types/fx';
import {
  FALLBACK_USD_RATES,
  formatCurrencyAmount,
  formatPercent,
} from './currencies';

export interface DuelNarrative {
  badgeLabel: string;
  headline: string;
  explanation: string;
  optimizerTip: string;
  winnerSide: WinnerSide;
  breakevenPercentOnTrack: number | null;
  spendPercentOnTrack: number;
  maxTrackTarget: number;
  distanceLabel: string;
  isAtOrNearBreakeven: boolean;
}

export interface ComputedCountryProfile extends CountryCostProfile {
  ratePerUsd: number;
  usdValuePerLocalUnit: number;
  monthlySavingsLocal: number;
  monthlyWageUsd: number;
  monthlyRentUsd: number;
  monthlyDailyNeedsUsd: number;
  monthlySavingsUsd: number;
  monthlyWageHold: number;
  monthlyRentHold: number;
  monthlyDailyNeedsHold: number;
  monthlySavingsHold: number;
  rentPercent: number;
  needsPercent: number;
  savingsPercent: number;
  isDeficit: boolean;
}

export type CountryTierSortMode = 'usd_strength' | 'savings_headroom';

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function buildOptimizerTip(
  input: FxCalculatorInput,
  result: FxCalculationResult,
): string {
  const { sourceCurrency, targetCurrency } = input;
  const { simulation, breakevenTarget, regime, rAPercent, rBPercent, sourceToTargetRate } =
    result;
  const effA = simulation.optionA.effectiveMarkupPercent;
  const effB = simulation.optionB.effectiveMarkupPercent;
  const fixedB = input.optionB.fixedFeeB;
  const isDynamic = input.optionB.feeMode === 'dynamic';

  if (isDynamic) {
    const cheapBatchTarget =
      fixedB > 0 ? (fixedB / 0.002) * sourceToTargetRate : 0;
    if (rAPercent > rBPercent + 0.05) {
      return `Biaya bergerak (${formatCurrencyAmount(fixedB, sourceCurrency)} + ${formatPercent(rBPercent)}). Total efektif saat ini ${formatPercent(effB)} vs kartu ${formatPercent(effA)}${cheapBatchTarget > 50 ? `. Kirim minimal ${formatCurrencyAmount(cheapBatchTarget, targetCurrency, { compact: true })} agar beban biaya dasar turun di bawah 0.20%, dan pilih transfer lokal dibanding top-up kartu.` : '. Pilih sumber dana transfer bank lokal agar fee tetap rendah.'}`;
    }
    return `Kartu saat ini (${formatPercent(effA)}) lebih hemat dari tarif dinamis (${formatPercent(effB)}). Gunakan kartu 0% FX atau tunggu kurs lebih baik.`;
  }

  if (regime === 'CROSSOVER_B_WINS_ABOVE' && fixedB > 0) {
    const sweetSpotSource = fixedB / 0.005;
    const sweetSpotTarget = sweetSpotSource * sourceToTargetRate;
    if (simulation.spendTarget < breakevenTarget) {
      return `Jangan pecah atau pakai wire untuk belanja di bawah ${formatCurrencyAmount(breakevenTarget, targetCurrency, { compact: true })} karena beban efektifnya membengkak ke ${formatPercent(effB)}. Pakai kartu 0% FX atau gabungkan pengiriman minimal ${formatCurrencyAmount(sweetSpotTarget, targetCurrency, { compact: true })} agar porsi fixed fee turun ke 0.50%.`;
    }
    return `Total fee efektif Pre-Convert saat ini ${formatPercent(effB)} (kartu ${formatPercent(effA)}). Untuk menekan fee lebih jauh menuju ${formatPercent(rBPercent)}, gabungkan transfer sekaligus minimal ${formatCurrencyAmount(sweetSpotTarget, targetCurrency, { compact: true })}.`;
  }

  if (regime === 'OPTION_B_ALWAYS') {
    return `Pre-Convert langsung menekan fee ke ${formatPercent(effB)} dari nominal terkecil sekalipun. Hindari memecah saldo lewat rute berbiaya tetap.`;
  }

  if (regime === 'OPTION_A_ALWAYS') {
    return `Direct Card (${formatPercent(effA)}) menghemat biaya tetap tanpa perlu kunci saldo. Pastikan mode weekend markup tidak aktif saat transaksi hari kerja.`;
  }

  return `Total fee kedua opsi seimbang di kisaran ${formatPercent(Math.min(effA, effB))}.`;
}

export function getDynamicDuelNarrative(
  input: FxCalculatorInput,
  result: FxCalculationResult,
): DuelNarrative {
  const { sourceCurrency, targetCurrency, plannedSpendTarget } = input;
  const { simulation, breakevenTarget, breakevenSource, regime, rAPercent, rBPercent } =
    result;

  const hasFinitePositiveBreakeven =
    Number.isFinite(breakevenTarget) && breakevenTarget > 0;

  const maxTrackTarget = hasFinitePositiveBreakeven
    ? Math.max(breakevenTarget * 2.2, plannedSpendTarget * 1.15, 100)
    : Math.max(plannedSpendTarget * 1.5, 2500);

  const spendPercentOnTrack = clamp((plannedSpendTarget / maxTrackTarget) * 100, 0, 100);
  const breakevenPercentOnTrack = hasFinitePositiveBreakeven
    ? clamp((breakevenTarget / maxTrackTarget) * 100, 0, 100)
    : null;

  const savingsPair = `${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)} (${formatCurrencyAmount(simulation.savingsTarget, targetCurrency)})`;
  const optimizerTip = buildOptimizerTip(input, result);

  if (regime === 'IDENTICAL') {
    return {
      badgeLabel: 'Impas',
      headline: 'Biaya kedua metode sama',
      explanation: `Keduanya memiliki fixed fee dan spread yang sama (${formatPercent(rAPercent)}). Pilih metode yang paling praktis.`,
      optimizerTip,
      winnerSide: 'TIE',
      breakevenPercentOnTrack: null,
      spendPercentOnTrack,
      maxTrackTarget,
      distanceLabel: 'Selisih 0',
      isAtOrNearBreakeven: true,
    };
  }

  if (regime === 'OPTION_B_ALWAYS') {
    return {
      badgeLabel: 'Pre-Convert Unggul',
      headline: `Hemat ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)} dengan Pre-Convert`,
      explanation: `Fixed fee Pre-Convert (${formatCurrencyAmount(input.optionB.fixedFeeB, sourceCurrency)}) tidak lebih mahal dan spread-nya (${formatPercent(rBPercent)}) lebih rendah dari kartu (${formatPercent(rAPercent)}), sehingga hemat ${savingsPair}.`,
      optimizerTip,
      winnerSide: 'B',
      breakevenPercentOnTrack: null,
      spendPercentOnTrack,
      maxTrackTarget,
      distanceLabel: 'Unggul sejak awal',
      isAtOrNearBreakeven: false,
    };
  }

  if (regime === 'OPTION_A_ALWAYS') {
    return {
      badgeLabel: 'Direct Card Unggul',
      headline: `Hemat ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)} dengan Direct Card`,
      explanation: `Potongan kartu (${formatPercent(rAPercent)}) lebih murah tanpa terbebani biaya fixed (${formatCurrencyAmount(input.optionB.fixedFeeB, sourceCurrency)}) dan spread Pre-Convert (${formatPercent(rBPercent)}).`,
      optimizerTip,
      winnerSide: 'A',
      breakevenPercentOnTrack: null,
      spendPercentOnTrack,
      maxTrackTarget,
      distanceLabel: 'Direct Card selalu unggul',
      isAtOrNearBreakeven: false,
    };
  }

  const diffTarget = plannedSpendTarget - breakevenTarget;
  const absDiffTarget = Math.abs(diffTarget);
  const absDiffSource = absDiffTarget * result.targetToSourceRate;
  const relativeRatio = breakevenTarget > 0 ? absDiffTarget / breakevenTarget : 0;
  const isAtOrNearBreakeven = relativeRatio <= 0.03;

  if (regime === 'CROSSOVER_B_WINS_ABOVE') {
    if (isAtOrNearBreakeven) {
      return {
        badgeLabel: 'Titik Impas',
        headline: `Tepat di batas impas ${formatCurrencyAmount(breakevenTarget, targetCurrency)}`,
        explanation: `Pada nominal ${formatCurrencyAmount(breakevenTarget, targetCurrency)} (${formatCurrencyAmount(breakevenSource, sourceCurrency)}), biaya tetap Pre-Convert (${formatCurrencyAmount(input.optionB.fixedFeeB, sourceCurrency)}) tepat terbayar oleh selisih spread ${formatPercent(rAPercent - rBPercent)}.`,
        optimizerTip,
        winnerSide: simulation.winner,
        breakevenPercentOnTrack,
        spendPercentOnTrack,
        maxTrackTarget,
        distanceLabel: `Selisih ${formatCurrencyAmount(absDiffTarget, targetCurrency)}`,
        isAtOrNearBreakeven: true,
      };
    }

    if (diffTarget < 0) {
      return {
        badgeLabel: 'Di Bawah Titik Impas',
        headline: `Direct Card hemat ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)}`,
        explanation: `Belanja kamu (${formatCurrencyAmount(plannedSpendTarget, targetCurrency)}) masih kurang ${formatCurrencyAmount(absDiffTarget, targetCurrency)} (${formatCurrencyAmount(absDiffSource, sourceCurrency)}) menuju titik impas ${formatCurrencyAmount(breakevenTarget, targetCurrency)}. Gunakan Direct Card agar hemat ${savingsPair}.`,
        optimizerTip,
        winnerSide: 'A',
        breakevenPercentOnTrack,
        spendPercentOnTrack,
        maxTrackTarget,
        distanceLabel: `-${formatCurrencyAmount(absDiffTarget, targetCurrency)}`,
        isAtOrNearBreakeven: false,
      };
    }

    const percentAbove = ((plannedSpendTarget / breakevenTarget - 1) * 100).toFixed(0);
    return {
      badgeLabel: 'Melampaui Titik Impas',
      headline: `Pre-Convert hemat ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)}`,
      explanation: `Belanja sudah lewat ${formatCurrencyAmount(absDiffTarget, targetCurrency)} (+${percentAbove}%) di atas titik impas ${formatCurrencyAmount(breakevenTarget, targetCurrency)}. Spread rendah (${formatPercent(rBPercent)} dibanding ${formatPercent(rAPercent)}) menutup biaya tetap dan menghemat ${savingsPair}.`,
      optimizerTip,
      winnerSide: 'B',
      breakevenPercentOnTrack,
      spendPercentOnTrack,
      maxTrackTarget,
      distanceLabel: `+${formatCurrencyAmount(absDiffTarget, targetCurrency)}`,
      isAtOrNearBreakeven: false,
    };
  }

  // CROSSOVER_A_WINS_ABOVE
  if (isAtOrNearBreakeven) {
    return {
      badgeLabel: 'Titik Impas',
      headline: `Tepat di batas impas ${formatCurrencyAmount(breakevenTarget, targetCurrency)}`,
      explanation: `Di nominal ${formatCurrencyAmount(breakevenTarget, targetCurrency)}, biaya kedua opsi nyaris sama. Di atas batas ini Direct Card mulai unggul.`,
      optimizerTip,
      winnerSide: simulation.winner,
      breakevenPercentOnTrack,
      spendPercentOnTrack,
      maxTrackTarget,
      distanceLabel: `Selisih ${formatCurrencyAmount(absDiffTarget, targetCurrency)}`,
      isAtOrNearBreakeven: true,
    };
  }

  if (diffTarget < 0) {
    return {
      badgeLabel: 'Di Bawah Titik Impas',
      headline: `Pre-Convert hemat ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)}`,
      explanation: `Di bawah ${formatCurrencyAmount(breakevenTarget, targetCurrency)}, Pre-Convert lebih hemat ${savingsPair}.`,
      optimizerTip,
      winnerSide: 'B',
      breakevenPercentOnTrack,
      spendPercentOnTrack,
      maxTrackTarget,
      distanceLabel: `-${formatCurrencyAmount(absDiffTarget, targetCurrency)}`,
      isAtOrNearBreakeven: false,
    };
  }

  return {
    badgeLabel: 'Melampaui Titik Impas',
    headline: `Direct Card hemat ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)}`,
    explanation: `Karena spread kartu lebih rendah (${formatPercent(rAPercent)} dibanding ${formatPercent(rBPercent)}), setelah melewati ${formatCurrencyAmount(breakevenTarget, targetCurrency)} Direct Card hemat ${savingsPair}.`,
    optimizerTip,
    winnerSide: 'A',
    breakevenPercentOnTrack,
    spendPercentOnTrack,
    maxTrackTarget,
    distanceLabel: `+${formatCurrencyAmount(absDiffTarget, targetCurrency)}`,
    isAtOrNearBreakeven: false,
  };
}

export function computeCountryInfographicStats(
  profile: CountryCostProfile,
  usdRates: Record<string, number>,
  holdCurrency: CurrencyCode,
): ComputedCountryProfile {
  const code = profile.currencyCode.toUpperCase();
  const hold = holdCurrency.toUpperCase();

  const ratePerUsd =
    usdRates[code] && usdRates[code] > 0
      ? usdRates[code]
      : FALLBACK_USD_RATES[code] ?? 1;

  const holdPerUsd =
    usdRates[hold] && usdRates[hold] > 0
      ? usdRates[hold]
      : FALLBACK_USD_RATES[hold] ?? 1;

  const fallbackPerUsd = FALLBACK_USD_RATES[code];
  const divergenceRatio =
    fallbackPerUsd && fallbackPerUsd > 0 ? ratePerUsd / fallbackPerUsd : 1;
  const localScale =
    divergenceRatio >= 4 || divergenceRatio <= 0.25 ? divergenceRatio : 1;

  const monthlyWageLocal = Math.round(profile.monthlyWageLocal * localScale);
  const monthlyRentLocal = Math.round(profile.monthlyRentLocal * localScale);
  const monthlyDailyNeedsLocal = Math.round(
    profile.monthlyDailyNeedsLocal * localScale,
  );

  const localToUsd = 1 / ratePerUsd;
  const localToHold = holdPerUsd / ratePerUsd;

  const monthlySavingsLocal =
    monthlyWageLocal - monthlyRentLocal - monthlyDailyNeedsLocal;

  const safeWage = Math.max(monthlyWageLocal, 1);
  const rentPercent = (monthlyRentLocal / safeWage) * 100;
  const needsPercent = (monthlyDailyNeedsLocal / safeWage) * 100;
  const savingsPercent = (monthlySavingsLocal / safeWage) * 100;

  return {
    ...profile,
    monthlyWageLocal,
    monthlyRentLocal,
    monthlyDailyNeedsLocal,
    ratePerUsd,
    usdValuePerLocalUnit: localToUsd,
    monthlySavingsLocal,
    monthlyWageUsd: monthlyWageLocal * localToUsd,
    monthlyRentUsd: monthlyRentLocal * localToUsd,
    monthlyDailyNeedsUsd: monthlyDailyNeedsLocal * localToUsd,
    monthlySavingsUsd: monthlySavingsLocal * localToUsd,
    monthlyWageHold: monthlyWageLocal * localToHold,
    monthlyRentHold: monthlyRentLocal * localToHold,
    monthlyDailyNeedsHold: monthlyDailyNeedsLocal * localToHold,
    monthlySavingsHold: monthlySavingsLocal * localToHold,
    rentPercent,
    needsPercent,
    savingsPercent,
    isDeficit: monthlySavingsLocal < 0,
  };
}

export function sortCountryProfiles(
  profiles: ComputedCountryProfile[],
  sortMode: CountryTierSortMode,
): ComputedCountryProfile[] {
  const copy = [...profiles];
  if (sortMode === 'usd_strength') {
    // Lowest ratePerUsd = highest USD value per 1 unit (KWD ~ 0.307 is #1 strongest)
    return copy.sort((a, b) => a.ratePerUsd - b.ratePerUsd);
  }
  // Highest net savings % first
  return copy.sort((a, b) => b.savingsPercent - a.savingsPercent);
}
