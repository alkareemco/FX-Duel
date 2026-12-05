import type {
  BreakevenRegime,
  FxCalculationResult,
  FxCalculatorInput,
  OptionEvaluation,
  TierRow,
  WinnerSide,
} from '../types/fx';
import { formatCurrencyAmount, formatExchangeRate, formatPercent } from './currencies';

export const WEEKEND_MARKUP_PERCENT = 0.5;
const EPSILON = 1e-9;

function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function sanitizePositiveRate(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) return 1;
  return rate;
}

function sanitizeTxCount(count: number): number {
  if (!Number.isFinite(count) || count < 1) return 1;
  return Math.round(count);
}

export function evaluateOptionAtSpend(
  spendTarget: number,
  sourceToTargetRate: number,
  fixedFeeSource: number,
  rateDecimal: number,
  numTransactions: number,
): OptionEvaluation {
  const safeSpendTarget = sanitizeNonNegative(spendTarget);
  const safeRate = sanitizePositiveRate(sourceToTargetRate);
  const targetToSourceRate = 1 / safeRate;
  const principalSource = safeSpendTarget * targetToSourceRate;
  const safeFixedFee = sanitizeNonNegative(fixedFeeSource);
  const variableFeeSource = principalSource * rateDecimal;
  const totalFeeSource = safeFixedFee + variableFeeSource;
  const totalFeeTarget = totalFeeSource * safeRate;
  const totalCostSource = principalSource + totalFeeSource;

  const effectiveTargetToSourceRate =
    safeSpendTarget > 0 ? totalCostSource / safeSpendTarget : targetToSourceRate;
  const effectiveSourceToTargetRate =
    totalCostSource > 0 ? safeSpendTarget / totalCostSource : safeRate;
  const effectiveMarkupPercent =
    principalSource > 0 ? (totalFeeSource / principalSource) * 100 : 0;

  return {
    principalSource,
    fixedFeeSource: safeFixedFee,
    variableFeeSource,
    totalFeeSource,
    totalFeeTarget,
    totalCostSource,
    effectiveTargetToSourceRate,
    effectiveSourceToTargetRate,
    effectiveMarkupPercent,
    feePerTransactionSource: totalFeeSource / sanitizeTxCount(numTransactions),
  };
}

export function determineWinner(feeA: number, feeB: number): WinnerSide {
  if (Math.abs(feeA - feeB) <= EPSILON) return 'TIE';
  return feeA < feeB ? 'A' : 'B';
}

export interface DynamicCalibrationResult {
  fixedFeeB: number;
  convertSpreadPercent: number;
  isTwoPointCalibrated: boolean;
  effectivePercentAtQuote1: number;
}

/**
 * Decomposes real-world provider quotes (e.g. Wise showing $44 USD at 8,000 CHF
 * and $15 USD at 2,627 CHF) into true base fixed fee + proportional % spread.
 */
export function calibrateDynamicFeeFromQuotes(
  spend1Target: number,
  fee1Source: number,
  spend2Target: number,
  fee2Source: number,
  sourceToTargetRate: number,
): DynamicCalibrationResult {
  const rate = sanitizePositiveRate(sourceToTargetRate);
  const s1 = sanitizeNonNegative(spend1Target);
  const f1 = sanitizeNonNegative(fee1Source);
  const s2 = sanitizeNonNegative(spend2Target);
  const f2 = sanitizeNonNegative(fee2Source);

  const p1 = s1 / rate;
  const p2 = s2 / rate;

  if (p1 <= EPSILON) {
    return {
      fixedFeeB: 0,
      convertSpreadPercent: 0,
      isTwoPointCalibrated: false,
      effectivePercentAtQuote1: 0,
    };
  }

  const effPct1 = (f1 / p1) * 100;

  if (p2 <= EPSILON || Math.abs(p1 - p2) <= EPSILON) {
    return {
      fixedFeeB: 0,
      convertSpreadPercent: Number(effPct1.toFixed(4)),
      isTwoPointCalibrated: false,
      effectivePercentAtQuote1: Number(effPct1.toFixed(4)),
    };
  }

  const [lowP, lowF, highP, highF] =
    p1 < p2 ? [p1, f1, p2, f2] : [p2, f2, p1, f1];

  const rawSlope = (highF - lowF) / (highP - lowP);
  if (!Number.isFinite(rawSlope) || rawSlope <= 0) {
    // Fee doesn't grow with amount -> genuine flat fee
    const avgFixed = (lowF + highF) / 2;
    return {
      fixedFeeB: Number(avgFixed.toFixed(2)),
      convertSpreadPercent: 0,
      isTwoPointCalibrated: true,
      effectivePercentAtQuote1: Number(effPct1.toFixed(4)),
    };
  }

  const rawFixed = highF - rawSlope * highP;
  if (rawFixed < 0) {
    // Volume discount / sub-linear rounding -> zero fixed, use quote1 effective %
    return {
      fixedFeeB: 0,
      convertSpreadPercent: Number(effPct1.toFixed(4)),
      isTwoPointCalibrated: true,
      effectivePercentAtQuote1: Number(effPct1.toFixed(4)),
    };
  }

  return {
    fixedFeeB: Number(rawFixed.toFixed(2)),
    convertSpreadPercent: Number((rawSlope * 100).toFixed(4)),
    isTwoPointCalibrated: true,
    effectivePercentAtQuote1: Number(effPct1.toFixed(4)),
  };
}

export function calculateFxBreakeven(input: FxCalculatorInput): FxCalculationResult {
  const sourceToTargetRate = sanitizePositiveRate(input.sourceToTargetRate);
  const targetToSourceRate = 1 / sourceToTargetRate;

  const fixedFeeA = sanitizeNonNegative(input.optionA.fixedFeeA);
  const fixedFeeB = sanitizeNonNegative(input.optionB.fixedFeeB);
  const cardFxFeePercent = sanitizeNonNegative(input.optionA.cardFxFeePercent);
  const networkSpreadPercent = sanitizeNonNegative(input.optionA.networkSpreadPercent);
  const weekendMarkupPercent = input.optionA.weekendMarkupEnabled
    ? WEEKEND_MARKUP_PERCENT
    : 0;
  const convertSpreadPercent = sanitizeNonNegative(input.optionB.convertSpreadPercent);

  const rAPercent = cardFxFeePercent + networkSpreadPercent + weekendMarkupPercent;
  const rBPercent = convertSpreadPercent;
  const rA = rAPercent / 100;
  const rB = rBPercent / 100;

  let regime: BreakevenRegime;
  let breakevenSource: number;

  if (rA - rB > EPSILON) {
    if (fixedFeeB - fixedFeeA > EPSILON) {
      regime = 'CROSSOVER_B_WINS_ABOVE';
      breakevenSource = (fixedFeeB - fixedFeeA) / (rA - rB);
    } else {
      regime = 'OPTION_B_ALWAYS';
      breakevenSource = 0;
    }
  } else if (rB - rA > EPSILON) {
    if (fixedFeeB - fixedFeeA >= -EPSILON) {
      regime = 'OPTION_A_ALWAYS';
      breakevenSource = Infinity;
    } else {
      // Option B has lower fixed fee and higher percentage spread:
      // Option B is cheaper below crossover, Option A is cheaper above crossover.
      regime = 'CROSSOVER_A_WINS_ABOVE';
      breakevenSource = (fixedFeeA - fixedFeeB) / (rB - rA);
    }
  } else {
    // rA === rB
    if (Math.abs(fixedFeeB - fixedFeeA) <= EPSILON) {
      regime = 'IDENTICAL';
      breakevenSource = 0;
    } else if (fixedFeeB > fixedFeeA) {
      regime = 'OPTION_A_ALWAYS';
      breakevenSource = Infinity;
    } else {
      regime = 'OPTION_B_ALWAYS';
      breakevenSource = 0;
    }
  }

  const breakevenTarget = Number.isFinite(breakevenSource)
    ? breakevenSource * sourceToTargetRate
    : Infinity;

  const plannedSpendTarget = sanitizeNonNegative(input.plannedSpendTarget);
  const numTransactions = sanitizeTxCount(input.numTransactions);

  const optionA = evaluateOptionAtSpend(
    plannedSpendTarget,
    sourceToTargetRate,
    fixedFeeA,
    rA,
    numTransactions,
  );
  const optionB = evaluateOptionAtSpend(
    plannedSpendTarget,
    sourceToTargetRate,
    fixedFeeB,
    rB,
    numTransactions,
  );

  const winner = determineWinner(optionA.totalCostSource, optionB.totalCostSource);
  const savingsSource = Math.abs(optionA.totalCostSource - optionB.totalCostSource);
  const savingsTarget = savingsSource * sourceToTargetRate;

  // Build 5-tier breakdown table
  const hasFinitePositiveBreakeven =
    Number.isFinite(breakevenTarget) && breakevenTarget > 0;
  const fallbackAnchor = plannedSpendTarget > 0 ? plannedSpendTarget : 1000;
  const anchorTarget = hasFinitePositiveBreakeven ? breakevenTarget : fallbackAnchor;
  const tierBasisLabel: 'breakeven' | 'planned' = hasFinitePositiveBreakeven
    ? 'breakeven'
    : 'planned';

  const multipliers = [
    { factor: 0.25, label: '0.25x' },
    { factor: 0.5, label: '0.5x' },
    { factor: 1, label: '1x' },
    { factor: 2, label: '2x' },
    { factor: 5, label: '5x' },
  ];

  const tiers: TierRow[] = multipliers.map(({ factor, label }) => {
    const spendTarget = anchorTarget * factor;
    const evalA = evaluateOptionAtSpend(
      spendTarget,
      sourceToTargetRate,
      fixedFeeA,
      rA,
      numTransactions,
    );
    const evalB = evaluateOptionAtSpend(
      spendTarget,
      sourceToTargetRate,
      fixedFeeB,
      rB,
      numTransactions,
    );

    const rowWinner = determineWinner(evalA.totalFeeSource, evalB.totalFeeSource);
    const netValueATarget = Math.max(0, spendTarget - evalA.totalFeeTarget);
    const netValueBTarget = Math.max(0, spendTarget - evalB.totalFeeTarget);
    const isBreakevenTier = hasFinitePositiveBreakeven && factor === 1;

    return {
      label: isBreakevenTier
        ? '1x Breakeven'
        : `${label} ${hasFinitePositiveBreakeven ? 'Breakeven' : 'Plan'}`,
      multiplierLabel: label,
      isBreakevenTier,
      spendTarget,
      principalSource: evalA.principalSource,
      feeASource: evalA.totalFeeSource,
      feeBSource: evalB.totalFeeSource,
      netValueATarget,
      netValueBTarget,
      savingsSource: Math.abs(evalA.totalFeeSource - evalB.totalFeeSource),
      winner: rowWinner,
    };
  });

  return {
    rA,
    rB,
    rAPercent,
    rBPercent,
    weekendMarkupPercent,
    sourceToTargetRate,
    targetToSourceRate,
    regime,
    breakevenSource,
    breakevenTarget,
    simulation: {
      spendTarget: plannedSpendTarget,
      numTransactions,
      avgSpendPerTxTarget: plannedSpendTarget / numTransactions,
      optionA,
      optionB,
      winner,
      savingsSource,
      savingsTarget,
    },
    tiers,
    tierBasisLabel,
  };
}

export interface ChartPoint {
  spendTarget: number;
  feeASource: number;
  feeBSource: number;
}

export function buildChartSeries(
  result: FxCalculationResult,
  fixedFeeA: number,
  fixedFeeB: number,
  steps = 40,
): { points: ChartPoint[]; maxSpendTarget: number; maxFeeSource: number } {
  const safePlanned = Math.max(result.simulation.spendTarget, 0);
  const finiteBreakeven =
    Number.isFinite(result.breakevenTarget) && result.breakevenTarget > 0
      ? result.breakevenTarget
      : 0;

  let maxSpendTarget: number;
  if (finiteBreakeven > 0) {
    maxSpendTarget = Math.max(finiteBreakeven * 2.5, safePlanned * 1.15);
  } else if (safePlanned > 0) {
    maxSpendTarget = safePlanned * 2;
  } else {
    maxSpendTarget = 5000;
  }

  if (maxSpendTarget <= 0) {
    maxSpendTarget = 5000;
  }

  const points: ChartPoint[] = [];
  let maxFeeSource = 0;

  for (let i = 0; i <= steps; i++) {
    const spendTarget = (maxSpendTarget * i) / steps;
    const principalSource = spendTarget * result.targetToSourceRate;
    const feeASource = sanitizeNonNegative(fixedFeeA) + principalSource * result.rA;
    const feeBSource = sanitizeNonNegative(fixedFeeB) + principalSource * result.rB;
    maxFeeSource = Math.max(maxFeeSource, feeASource, feeBSource);
    points.push({ spendTarget, feeASource, feeBSource });
  }

  if (maxFeeSource <= 0) {
    maxFeeSource = 100;
  }

  return { points, maxSpendTarget, maxFeeSource };
}

export function buildClipboardSummary(
  input: FxCalculatorInput,
  result: FxCalculationResult,
  rateProviderLabel: string,
): string {
  const { sourceCurrency, targetCurrency } = input;
  const { simulation } = result;

  const breakevenLine =
    result.regime === 'OPTION_B_ALWAYS'
      ? `Option B (Pre-Convert) is ALWAYS cheaper (Breakeven: 0 ${sourceCurrency})`
      : result.regime === 'OPTION_A_ALWAYS'
        ? `Option A (Direct Card) is ALWAYS cheaper (Option B never breaks even)`
        : result.regime === 'IDENTICAL'
          ? `Option A and Option B have identical costs at all spend levels`
          : `${formatCurrencyAmount(result.breakevenTarget, targetCurrency)} (${formatCurrencyAmount(result.breakevenSource, sourceCurrency)})`;

  const winnerLine =
    simulation.winner === 'TIE'
      ? `Tie — both options cost ${formatCurrencyAmount(simulation.optionA.totalCostSource, sourceCurrency)}`
      : `${simulation.winner === 'B' ? 'Option B (Pre-Convert)' : 'Option A (Direct Card)'} saves ${formatCurrencyAmount(simulation.savingsSource, sourceCurrency)} (${formatCurrencyAmount(simulation.savingsTarget, targetCurrency)})`;

  return [
    `FX Breakeven & Multi-Currency Optimizer (${sourceCurrency} -> ${targetCurrency})`,
    `Mid-Market Rate (${rateProviderLabel}): 1 ${targetCurrency} = ${formatExchangeRate(result.targetToSourceRate)} ${sourceCurrency} | 1 ${sourceCurrency} = ${formatExchangeRate(result.sourceToTargetRate)} ${targetCurrency}`,
    ``,
    `Breakeven Point: ${breakevenLine}`,
    `Option A (Direct Card): ${formatCurrencyAmount(input.optionA.fixedFeeA, sourceCurrency)} fixed + ${formatPercent(result.rAPercent)} total FX & spread${input.optionA.weekendMarkupEnabled ? ' (incl. +0.50% weekend markup)' : ''}`,
    `Option B (Pre-Convert): ${formatCurrencyAmount(input.optionB.fixedFeeB, sourceCurrency)} fixed + ${formatPercent(result.rBPercent)} conversion spread`,
    ``,
    `Planned Spend: ${formatCurrencyAmount(simulation.spendTarget, targetCurrency)}`,
    `Option A Total Cost: ${formatCurrencyAmount(simulation.optionA.totalCostSource, sourceCurrency)} (Fees: ${formatCurrencyAmount(simulation.optionA.totalFeeSource, sourceCurrency)})`,
    `Option B Total Cost: ${formatCurrencyAmount(simulation.optionB.totalCostSource, sourceCurrency)} (Fees: ${formatCurrencyAmount(simulation.optionB.totalFeeSource, sourceCurrency)})`,
    `Winner: ${winnerLine}`,
  ].join('\n');
}
