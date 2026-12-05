import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChartSeries,
  buildClipboardSummary,
  calculateFxBreakeven,
  calibrateDynamicFeeFromQuotes,
} from './fxCalculations';
import { formatCurrencyAmount, formatExchangeRate } from './currencies';
import { BANK_TEMPLATES } from '../data/bankTemplates';
import type { FxCalculatorInput } from '../types/fx';

test('calculates exact breakeven for SC HK HKD->AUD via SWIFT', () => {
  const input: FxCalculatorInput = {
    sourceCurrency: 'HKD',
    targetCurrency: 'AUD',
    sourceToTargetRate: 0.2, // 1 AUD = 5.00 HKD
    optionA: {
      fixedFeeA: 0,
      cardFxFeePercent: 1.95,
      networkSpreadPercent: 0.3,
      weekendMarkupEnabled: false,
    },
    optionB: {
      fixedFeeB: 185,
      convertSpreadPercent: 0,
    },
    plannedSpendTarget: 2500,
    numTransactions: 25,
  };

  const res = calculateFxBreakeven(input);
  // rA = 2.25% = 0.0225, rB = 0
  // breakevenSource = 185 / 0.0225 = 8222.2222...
  assert.equal(res.regime, 'CROSSOVER_B_WINS_ABOVE');
  assert.ok(Math.abs(res.breakevenSource - 185 / 0.0225) < 1e-6);
  assert.ok(Math.abs(res.breakevenTarget - (185 / 0.0225) * 0.2) < 1e-6);

  // At 2,500 AUD (= 12,500 HKD principal), Option B saves 12500*0.0225 - 185 = 281.25 - 185 = 96.25 HKD
  assert.equal(res.simulation.winner, 'B');
  assert.ok(Math.abs(res.simulation.savingsSource - 96.25) < 1e-6);
});

test('weekend markup adds +0.50% to Option A and lowers breakeven', () => {
  const baseInput: FxCalculatorInput = {
    sourceCurrency: 'HKD',
    targetCurrency: 'AUD',
    sourceToTargetRate: 0.1952,
    optionA: {
      fixedFeeA: 0,
      cardFxFeePercent: 1.95,
      networkSpreadPercent: 0.3,
      weekendMarkupEnabled: false,
    },
    optionB: {
      fixedFeeB: 185,
      convertSpreadPercent: 0,
    },
    plannedSpendTarget: 2500,
    numTransactions: 10,
  };

  const weekday = calculateFxBreakeven(baseInput);
  const weekend = calculateFxBreakeven({
    ...baseInput,
    optionA: { ...baseInput.optionA, weekendMarkupEnabled: true },
  });

  assert.ok(Math.abs(weekend.rAPercent - 2.75) < 1e-9);
  assert.ok(weekend.breakevenSource < weekday.breakevenSource);
});

test('returns breakevenSource = 0 when rA > rB and fixedFeeB <= fixedFeeA', () => {
  const scInApp = BANK_TEMPLATES[1];
  const res = calculateFxBreakeven({
    sourceCurrency: scInApp.sourceCurrency,
    targetCurrency: scInApp.targetCurrency,
    sourceToTargetRate: 0.1952,
    optionA: scInApp.optionA,
    optionB: scInApp.optionB,
    plannedSpendTarget: 1000,
    numTransactions: 5,
  });

  assert.equal(res.regime, 'OPTION_B_ALWAYS');
  assert.equal(res.breakevenSource, 0);
  assert.equal(res.breakevenTarget, 0);
  assert.equal(res.simulation.winner, 'B');
  assert.equal(res.tierBasisLabel, 'planned');
  assert.equal(res.tiers.length, 5);
});

test('returns breakevenSource = Infinity when rA <= rB and fixedFeeB >= fixedFeeA', () => {
  const res = calculateFxBreakeven({
    sourceCurrency: 'HKD',
    targetCurrency: 'AUD',
    sourceToTargetRate: 0.1952,
    optionA: {
      fixedFeeA: 0,
      cardFxFeePercent: 0,
      networkSpreadPercent: 0.4,
      weekendMarkupEnabled: false,
    },
    optionB: {
      fixedFeeB: 185,
      convertSpreadPercent: 0.6,
    },
    plannedSpendTarget: 5000,
    numTransactions: 20,
  });

  assert.equal(res.regime, 'OPTION_A_ALWAYS');
  assert.equal(res.breakevenSource, Infinity);
  assert.equal(res.breakevenTarget, Infinity);
  assert.equal(res.simulation.winner, 'A');
  assert.equal(res.tierBasisLabel, 'planned');
  assert.ok(Number.isFinite(res.tiers[2].spendTarget));
});

test('handles zero-division / identical rates and fees gracefully', () => {
  const res = calculateFxBreakeven({
    sourceCurrency: 'USD',
    targetCurrency: 'EUR',
    sourceToTargetRate: 0.92,
    optionA: {
      fixedFeeA: 10,
      cardFxFeePercent: 0.5,
      networkSpreadPercent: 0,
      weekendMarkupEnabled: false,
    },
    optionB: {
      fixedFeeB: 10,
      convertSpreadPercent: 0.5,
    },
    plannedSpendTarget: 1000,
    numTransactions: 4,
  });

  assert.equal(res.regime, 'IDENTICAL');
  assert.equal(res.simulation.winner, 'TIE');
  assert.equal(res.simulation.savingsSource, 0);
});

test('formats IDR/JPY/KRW with 0 decimals and HKD/AUD/USD with 2 decimals', () => {
  assert.equal(formatCurrencyAmount(50000.75, 'IDR'), '50,001 IDR');
  assert.equal(formatCurrencyAmount(12345.4, 'JPY'), '12,345 JPY');
  assert.equal(formatCurrencyAmount(98000, 'KRW'), '98,000 KRW');
  assert.equal(formatCurrencyAmount(185, 'HKD'), '185.00 HKD');
  assert.equal(formatCurrencyAmount(2500.5, 'AUD'), '2,500.50 AUD');
  assert.equal(formatExchangeRate(0.0004875), '0.000488');
  assert.equal(formatExchangeRate(5.124), '5.1240');
});

test('builds chart series and clipboard summary cleanly', () => {
  const input: FxCalculatorInput = {
    sourceCurrency: 'IDR',
    targetCurrency: 'HKD',
    sourceToTargetRate: 0.0005,
    optionA: BANK_TEMPLATES[3].optionA,
    optionB: BANK_TEMPLATES[3].optionB,
    plannedSpendTarget: 10000,
    numTransactions: 20,
  };
  const res = calculateFxBreakeven(input);
  const chart = buildChartSeries(res, input.optionA.fixedFeeA, input.optionB.fixedFeeB);
  assert.equal(chart.points.length, 41);
  assert.ok(chart.maxSpendTarget >= res.breakevenTarget * 2.5);

  const summary = buildClipboardSummary(input, res, 'Frankfurter API');
  assert.match(summary, /IDR -> HKD/);
  assert.match(summary, /Breakeven Point:/);
  assert.match(summary, /Winner:/);
});

test('calibrates Wise tiered USD->CHF quotes ($44 at 8000 CHF, $15 at 2627 CHF) into true fixed + % spread', () => {
  const rate = 0.884; // 1 USD = 0.884 CHF
  const cal = calibrateDynamicFeeFromQuotes(8000, 44, 2627, 15, rate);
  assert.equal(cal.isTwoPointCalibrated, true);
  assert.ok(cal.fixedFeeB > 0.5 && cal.fixedFeeB < 1.2);
  assert.ok(cal.convertSpreadPercent > 0.45 && cal.convertSpreadPercent < 0.51);

  // Verify calibrated parameters reproduce ~$44 at 8,000 CHF and ~$15 at 2,627 CHF
  const resAt8k = calculateFxBreakeven({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    sourceToTargetRate: rate,
    optionA: {
      fixedFeeA: 0,
      cardFxFeePercent: 1.5,
      networkSpreadPercent: 0.35,
      weekendMarkupEnabled: false,
    },
    optionB: {
      fixedFeeB: cal.fixedFeeB,
      convertSpreadPercent: cal.convertSpreadPercent,
      feeMode: 'dynamic',
    },
    plannedSpendTarget: 8000,
    numTransactions: 1,
  });

  const resAt2627 = calculateFxBreakeven({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    sourceToTargetRate: rate,
    optionA: {
      fixedFeeA: 0,
      cardFxFeePercent: 1.5,
      networkSpreadPercent: 0.35,
      weekendMarkupEnabled: false,
    },
    optionB: {
      fixedFeeB: cal.fixedFeeB,
      convertSpreadPercent: cal.convertSpreadPercent,
      feeMode: 'dynamic',
    },
    plannedSpendTarget: 2627,
    numTransactions: 1,
  });

  assert.ok(Math.abs(resAt8k.simulation.optionB.totalFeeSource - 44) < 0.05);
  assert.ok(Math.abs(resAt2627.simulation.optionB.totalFeeSource - 15) < 0.05);
  // True breakeven stays fixed around ~53 CHF instead of jumping from 2627 to 895!
  assert.ok(Math.abs(resAt8k.breakevenTarget - resAt2627.breakevenTarget) < 1e-6);
  assert.ok(resAt8k.breakevenTarget < 100);
});
