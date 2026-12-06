import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK_TEMPLATES } from '../data/bankTemplates';
import { COUNTRY_COST_PROFILES } from '../data/countryCostData';
import type { FxCalculatorInput } from '../types/fx';
import { calculateFxBreakeven } from './fxCalculations';
import {
  computeCountryInfographicStats,
  getDynamicDuelNarrative,
  sortCountryProfiles,
} from './livingInfographic';

test('getDynamicDuelNarrative switches explanation smoothly below, at, and above breakeven', () => {
  const scSwift = BANK_TEMPLATES[0];
  const baseInput: FxCalculatorInput = {
    sourceCurrency: 'HKD',
    targetCurrency: 'AUD',
    sourceToTargetRate: 0.2, // 1 AUD = 5 HKD -> breakevenSource = 185/0.0225 = 8222.22 HKD = 1644.44 AUD
    optionA: scSwift.optionA,
    optionB: scSwift.optionB,
    plannedSpendTarget: 800,
    numTransactions: 10,
  };

  // Below breakeven
  const resBelow = calculateFxBreakeven(baseInput);
  const narBelow = getDynamicDuelNarrative(baseInput, resBelow);
  assert.equal(narBelow.winnerSide, 'A');
  assert.match(narBelow.badgeLabel, /Di Bawah/);
  assert.equal(narBelow.isAtOrNearBreakeven, false);

  // Near breakeven
  const inputAt: FxCalculatorInput = { ...baseInput, plannedSpendTarget: 1645 };
  const resAt = calculateFxBreakeven(inputAt);
  const narAt = getDynamicDuelNarrative(inputAt, resAt);
  assert.equal(narAt.isAtOrNearBreakeven, true);
  assert.match(narAt.badgeLabel, /Titik Impas/);

  // Above breakeven
  const inputAbove: FxCalculatorInput = { ...baseInput, plannedSpendTarget: 3200 };
  const resAbove = calculateFxBreakeven(inputAbove);
  const narAbove = getDynamicDuelNarrative(inputAbove, resAbove);
  assert.equal(narAbove.winnerSide, 'B');
  assert.match(narAbove.badgeLabel, /Melampaui/);
  assert.ok(narAbove.optimizerTip.length > 20);
  assert.ok(narBelow.optimizerTip.length > 20);
});

test('computes country infographic stats in USD and hold currency, highlighting HK headroom vs ID warning', () => {
  const usdRates: Record<string, number> = {
    USD: 1,
    KWD: 0.307,
    CHF: 0.88,
    HKD: 7.78,
    IDR: 16000,
  };

  const hkProfile = COUNTRY_COST_PROFILES.find((p) => p.currencyCode === 'HKD')!;
  const idProfile = COUNTRY_COST_PROFILES.find((p) => p.currencyCode === 'IDR')!;
  const chfProfile = COUNTRY_COST_PROFILES.find((p) => p.currencyCode === 'CHF')!;
  const kwdProfile = COUNTRY_COST_PROFILES.find((p) => p.currencyCode === 'KWD')!;

  const hkStats = computeCountryInfographicStats(hkProfile, usdRates, 'IDR');
  const idStats = computeCountryInfographicStats(idProfile, usdRates, 'IDR');
  const chfStats = computeCountryInfographicStats(chfProfile, usdRates, 'USD');
  const kwdStats = computeCountryInfographicStats(kwdProfile, usdRates, 'USD');

  // HK intern keeps positive net savings (~2,850 HKD > 0) while Indonesia entry/intern profile shows deficit
  assert.ok(hkStats.monthlySavingsLocal > 2500);
  assert.equal(hkStats.isDeficit, false);
  assert.ok(hkStats.monthlyWageHold > 14_000_000); // > 14 jt IDR equivalent

  assert.equal(idStats.status, 'warning');
  assert.equal(idStats.isDeficit, true);
  assert.ok(idStats.rentPercent > 100);

  // USD Strength sorting puts KWD #1, CHF before HKD and IDR
  const sortedByStrength = sortCountryProfiles(
    [idStats, hkStats, chfStats, kwdStats],
    'usd_strength',
  );
  assert.equal(sortedByStrength[0].currencyCode, 'KWD');
  assert.equal(sortedByStrength[1].currencyCode, 'CHF');
  assert.equal(sortedByStrength[3].currencyCode, 'IDR');

  // Savings headroom puts KWD/HKD/CHF at top, IDR deficit last
  const sortedBySavings = sortCountryProfiles(
    [idStats, hkStats, chfStats, kwdStats],
    'savings_headroom',
  );
  assert.equal(sortedBySavings[sortedBySavings.length - 1].currencyCode, 'IDR');
});

test('COUNTRY_COST_PROFILES covers every sovereign world currency up to ZWL Zimbabwe', async () => {
  const { WORLD_CURRENCIES } = await import('../data/worldCurrencies');
  const { COUNTRY_COST_PROFILE_MAP } = await import('../data/countryCostData');

  assert.equal(COUNTRY_COST_PROFILES.length, WORLD_CURRENCIES.length);
  assert.ok(COUNTRY_COST_PROFILES.length >= 149);

  const zwl = COUNTRY_COST_PROFILE_MAP['ZWL'];
  assert.ok(zwl);
  assert.equal(zwl.countryName, 'Zimbabwe');
  assert.equal(zwl.status, 'warning');

  const zwlStats = computeCountryInfographicStats(zwl, { USD: 1, ZWL: 13.8 }, 'USD');
  assert.ok(zwlStats.monthlyWageLocal > 0);
  assert.ok(zwlStats.rentPercent > 0);
  assert.equal(zwlStats.isDeficit, true);

  // Legacy/redenominated live rate (~65,000 ZWL per USD) rescales cleanly instead of showing $0.07 USD
  const zwlLegacyStats = computeCountryInfographicStats(zwl, { USD: 1, ZWL: 65000 }, 'USD');
  assert.ok(zwlLegacyStats.monthlyWageUsd > 150 && zwlLegacyStats.monthlyWageUsd < 230);
  assert.equal(zwlLegacyStats.isDeficit, true);
});
