import assert from 'node:assert/strict';
import test from 'node:test';
import { KC_FED_2026_COUNTRIES } from '../data/cardInterchangeData.ts';
import {
  computeCreditPercent,
  computeDebitPercent,
  findCountryInterchangeRecord,
  resolveCardBenchmark,
} from './cardInterchange.ts';

test('KC Fed August 2026 dataset covers all 35 jurisdictions cleanly', () => {
  assert.equal(KC_FED_2026_COUNTRIES.length, 35);
});

test('Australia (AUD) resolves exact KC Fed 2026 debit, credit, premium, and APAC cross-border rates', () => {
  const debitRes = resolveCardBenchmark('HKD', 'AUD', 'debit', 'retail');
  assert.equal(debitRes.isDirectCountryMatch, true);
  assert.equal(debitRes.spreadPercent, 0.13); // 5.08 cents / $40 = 0.127 -> 0.13%
  assert.equal(debitRes.crossBorderCreditPercent, 1.22); // HKD (APAC) -> AUD APAC intra-regional

  const creditRes = resolveCardBenchmark('HKD', 'AUD', 'credit', 'retail');
  assert.equal(creditRes.spreadPercent, 0.22);

  const premRes = resolveCardBenchmark('HKD', 'AUD', 'premium', 'retail');
  assert.equal(premRes.spreadPercent, 0.87); // avg(0.88, 0.869) = 0.8745 -> 0.87%
});

test('Switzerland (CHF) and EU (EUR) respect exact regulated/WEKO interchange rates', () => {
  const chfDebit = resolveCardBenchmark('USD', 'CHF', 'debit', 'retail');
  assert.equal(chfDebit.spreadPercent, 0.12); // 4.8 cents / $40 = 0.12%

  const chfCredit = resolveCardBenchmark('USD', 'CHF', 'credit', 'retail');
  assert.equal(chfCredit.spreadPercent, 0.44); // avg(0.44, 0.43) = 0.435 -> 0.44%

  const eurDebit = resolveCardBenchmark('IDR', 'EUR', 'debit', 'retail');
  assert.equal(eurDebit.spreadPercent, 0.2); // 8 cents / $40 = 0.20%

  const eurCredit = resolveCardBenchmark('IDR', 'EUR', 'credit', 'retail');
  assert.equal(eurCredit.spreadPercent, 0.3);
});

test('USA (USD) and Japan (JPY) reflect sector & tier variations accurately', () => {
  const usRetail = resolveCardBenchmark('EUR', 'USD', 'credit', 'retail');
  const usEcomm = resolveCardBenchmark('EUR', 'USD', 'credit', 'ecomm');
  assert.ok(usEcomm.spreadPercent > usRetail.spreadPercent);
  assert.equal(usRetail.domesticDebitPercent, 0.58); // 23 cents / 40 = 0.575 -> 0.58%

  const jpRecord = findCountryInterchangeRecord('JPY');
  assert.ok(jpRecord);
  assert.equal(computeCreditPercent(jpRecord, 'retail', false), 1.85);
  assert.equal(computeCreditPercent(jpRecord, 'retail', true), 2.5);
  assert.equal(computeDebitPercent(jpRecord), null);
});

test('Non-KC-Fed APAC currencies (IDR -> HKD) fall back honestly to crawled Visa APAC Intra-Regional schedule', () => {
  const res = resolveCardBenchmark('IDR', 'HKD', 'credit', 'retail');
  assert.equal(res.isDirectCountryMatch, false);
  assert.equal(res.spreadPercent, 1.22);
  assert.match(res.basisLabel, /Visa APAC Intra-Regional/);
});
