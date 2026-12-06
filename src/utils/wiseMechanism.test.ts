import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalWiseScheduleFallback,
  buildWiseAnchors,
  decomposeWiseQuotes,
  pickWisePaymentOption,
  type RawWiseApiQuote,
} from './wiseMechanism.ts';

test('buildWiseAnchors scales low and high targets appropriately by USD exchange rate', () => {
  const chfAnchors = buildWiseAnchors(0.79, 8000);
  assert.equal(chfAnchors.lowTarget, 240);
  assert.equal(chfAnchors.highTarget, 2750);
  assert.equal(chfAnchors.activeTarget, 8000);

  const idrAnchors = buildWiseAnchors(16200, 10000000);
  assert.equal(idrAnchors.lowTarget, 4900000);
  assert.equal(idrAnchors.highTarget, 56700000);
});

test('pickWisePaymentOption prefers FPS/PayNow bank rails for bank and debit card for card', () => {
  const quote: RawWiseApiQuote = {
    rate: 0.195,
    targetAmount: 1000,
    paymentOptions: [
      {
        payIn: 'BANK_TRANSFER',
        disabled: false,
        sourceAmount: 5150,
        targetAmount: 1000,
        fee: { transferwise: 28, payIn: 0, total: 28 },
      },
      {
        payIn: 'HK_FPS_ID',
        disabled: false,
        sourceAmount: 5148,
        targetAmount: 1000,
        formattedEstimatedDelivery: 'dalam beberapa detik',
        fee: { transferwise: 28, payIn: 0, total: 28 },
      },
      {
        payIn: 'VISA_DEBIT_OR_PREPAID',
        disabled: false,
        sourceAmount: 5210,
        targetAmount: 1000,
        fee: { transferwise: 28, payIn: 60, total: 88 },
      },
    ],
  };

  const bankOpt = pickWisePaymentOption(quote, 'bank');
  assert.ok(bankOpt);
  assert.equal(bankOpt.payIn, 'HK_FPS_ID');
  assert.equal(bankOpt.payInLabel, 'FPS HK');
  assert.equal(bankOpt.totalFeeSource, 28);

  const cardOpt = pickWisePaymentOption(quote, 'card');
  assert.ok(cardOpt);
  assert.equal(cardOpt.payIn, 'VISA_DEBIT_OR_PREPAID');
  assert.equal(cardOpt.totalFeeSource, 88);
});

test('decomposeWiseQuotes extracts USD -> CHF linear fixed fee + variable spread cleanly', () => {
  const rate = 0.793131;
  const lowQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 240,
    paymentOptions: [
      {
        payIn: 'BANK_TRANSFER',
        sourceAmount: 311.35,
        targetAmount: 240,
        formattedEstimatedDelivery: 'dalam 2 hari',
        fee: { payIn: 6.11, transferwise: 2.64, total: 8.75 },
      },
      {
        payIn: 'DEBIT',
        sourceAmount: 314.5,
        targetAmount: 240,
        fee: { payIn: 4.9, transferwise: 2.64, total: 7.54 },
      },
    ],
  };

  const highQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 2750,
    paymentOptions: [
      {
        payIn: 'BANK_TRANSFER',
        sourceAmount: 3484.91,
        targetAmount: 2750,
        formattedEstimatedDelivery: 'dalam 2 hari',
        fee: { payIn: 6.11, transferwise: 11.5, total: 17.61 },
      },
      {
        payIn: 'DEBIT',
        sourceAmount: 3520,
        targetAmount: 2750,
        fee: { payIn: 52, transferwise: 11.5, total: 63.5 },
      },
    ],
  };

  const activeQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 8000,
    paymentOptions: [
      {
        payIn: 'BANK_TRANSFER',
        sourceAmount: 10120.75,
        targetAmount: 8000,
        formattedEstimatedDelivery: 'dalam 2 hari',
        fee: { payIn: 6.11, transferwise: 30.03, total: 36.14 },
      },
    ],
  };

  const res = decomposeWiseQuotes({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    payInGroup: 'bank',
    lowQuote,
    highQuote,
    activeQuote,
  });

  assert.equal(res.supported, true);
  assert.equal(res.payInCode, 'BANK_TRANSFER');
  assert.ok(Math.abs(res.fixedFeeB - 7.9) <= 0.05);
  assert.ok(Math.abs(res.convertSpreadPercent - 0.28) <= 0.02);
  assert.equal(res.activeQuoteTotalFeeSource, 36.14);
  assert.equal(res.hasCardAlternative, false);
  assert.equal(res.volumeDiscountActive, false);
});

test('decomposeWiseQuotes activates volume discount anchor when active send is large and cheaper %', () => {
  const rate = 0.8;
  const lowQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 240,
    paymentOptions: [
      { payIn: 'BANK_TRANSFER', targetAmount: 240, fee: { payIn: 6.11, transferwise: 2.63, total: 8.74 } },
    ],
  };
  const highQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 2750,
    paymentOptions: [
      { payIn: 'BANK_TRANSFER', targetAmount: 2750, fee: { payIn: 6.11, transferwise: 11.42, total: 17.53 } },
    ],
  };
  // Suppose at 100,000 CHF (125,000 USD principal), Wise applies volume discount dropping rate to ~0.22%
  const activeQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 100000,
    paymentOptions: [
      { payIn: 'BANK_TRANSFER', targetAmount: 100000, fee: { payIn: 6.11, transferwise: 268.89, total: 275 } },
    ],
  };

  const res = decomposeWiseQuotes({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    payInGroup: 'bank',
    lowQuote,
    highQuote,
    activeQuote,
  });

  assert.equal(res.supported, true);
  assert.equal(res.volumeDiscountActive, true);
  assert.ok(res.convertSpreadPercent < 0.24);
});

test('decomposeWiseQuotes marks card unavailable when activeQuote disables card above Wise card limit', () => {
  const rate = 0.85;
  const lowQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 240,
    paymentOptions: [
      { payIn: 'BANK_TRANSFER', targetAmount: 240, fee: { payIn: 6.11, transferwise: 2.58, total: 8.69 } },
      { payIn: 'DEBIT', targetAmount: 240, fee: { payIn: 4.1, transferwise: 2.35, total: 6.45 } },
    ],
  };
  const highQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 2750,
    paymentOptions: [
      { payIn: 'BANK_TRANSFER', targetAmount: 2750, fee: { payIn: 6.11, transferwise: 10.83, total: 16.94 } },
    ],
  };
  const activeQuote: RawWiseApiQuote = {
    rate,
    targetAmount: 8000,
    paymentOptions: [
      { payIn: 'BANK_TRANSFER', targetAmount: 8000, fee: { payIn: 6.11, transferwise: 28.06, total: 34.17 } },
    ],
  };

  const bankRes = decomposeWiseQuotes({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    payInGroup: 'bank',
    lowQuote,
    highQuote,
    activeQuote,
  });
  assert.equal(bankRes.supported, true);
  assert.equal(bankRes.hasCardAlternative, false);

  const cardRes = decomposeWiseQuotes({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    payInGroup: 'card',
    lowQuote,
    highQuote,
    activeQuote,
  });
  assert.equal(cardRes.supported, false);
  assert.equal(cardRes.hasCardAlternative, false);
});

test('buildLocalWiseScheduleFallback computes realistic local schedules when /api/wise-mechanism is unavailable', () => {
  const usdToChf = buildLocalWiseScheduleFallback({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    targetAmount: 8000,
    sourcePerUsd: 1,
    targetPerUsd: 0.88,
    payInGroup: 'bank',
  });
  assert.equal(usdToChf.supported, true);
  assert.equal(usdToChf.source, 'fallback_estimate');
  assert.ok(Math.abs(usdToChf.fixedFeeB - 7.9) <= 0.05);
  assert.equal(usdToChf.convertSpreadPercent, 0.28);
  assert.equal(usdToChf.hasCardAlternative, false);
  assert.equal(usdToChf.volumeDiscountActive, false);

  const hkdCardOk = buildLocalWiseScheduleFallback({
    sourceCurrency: 'HKD',
    targetCurrency: 'AUD',
    targetAmount: 1000,
    sourcePerUsd: 7.78,
    targetPerUsd: 1.54,
    payInGroup: 'card',
  });
  assert.equal(hkdCardOk.supported, true);
  assert.equal(hkdCardOk.payInCode, 'CARD');
  assert.equal(hkdCardOk.convertSpreadPercent, 4.12);

  const largeBankVolume = buildLocalWiseScheduleFallback({
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    targetAmount: 40000,
    sourcePerUsd: 1,
    targetPerUsd: 0.88,
    payInGroup: 'bank',
  });
  assert.equal(largeBankVolume.supported, true);
  assert.equal(largeBankVolume.volumeDiscountActive, true);
  assert.ok(largeBankVolume.convertSpreadPercent < 0.28);
});
