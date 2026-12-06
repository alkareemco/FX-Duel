import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK_TEMPLATES } from '../data/bankTemplates';
import type { FxCalculatorInput } from '../types/fx';
import {
  PERSISTENCE_STORAGE_KEY,
  loadSavedAppState,
  pushRecentCheck,
  saveAppState,
} from './persistence';

function makeDefaultInput(): FxCalculatorInput {
  const tpl = BANK_TEMPLATES[0];
  return {
    sourceCurrency: tpl.sourceCurrency,
    targetCurrency: tpl.targetCurrency,
    sourceToTargetRate: 0.195,
    optionA: { ...tpl.optionA },
    optionB: { ...tpl.optionB },
    plannedSpendTarget: tpl.defaultPlannedSpendTarget,
    numTransactions: 1,
  };
}

test('pushRecentCheck deduplicates corridor+mode, moves latest to top, and caps maxItems', () => {
  let list = pushRecentCheck([], {
    sourceCurrency: 'hkd',
    targetCurrency: 'aud',
    plannedSpendTarget: 2500,
    feeMode: 'flat',
    winner: 'B',
    savingsSource: 90,
  });
  list = pushRecentCheck(list, {
    sourceCurrency: 'USD',
    targetCurrency: 'CHF',
    plannedSpendTarget: 8000,
    feeMode: 'dynamic',
    winner: 'B',
    savingsSource: 112,
  });
  list = pushRecentCheck(list, {
    sourceCurrency: 'HKD',
    targetCurrency: 'AUD',
    plannedSpendTarget: 4000,
    feeMode: 'flat',
    winner: 'B',
    savingsSource: 160,
  });

  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'HKD->AUD:flat');
  assert.equal(list[0].plannedSpendTarget, 4000);
  assert.equal(list[1].id, 'USD->CHF:dynamic');
});

test('loadSavedAppState and saveAppState round-trip state cleanly via localStorage', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };

  try {
    const defInput = makeDefaultInput();
    const initial = loadSavedAppState(defInput, BANK_TEMPLATES[0]);
    assert.equal(initial.input.sourceCurrency, 'HKD');
    assert.equal(initial.theme, 'dark');

    saveAppState({
      version: 1,
      theme: 'light',
      activeTab: 'duel',
      activeTemplateId: null,
      manualRateEnabled: false,
      manualRateValue: 0.88,
      input: {
        ...defInput,
        sourceCurrency: 'USD',
        targetCurrency: 'CHF',
        plannedSpendTarget: 6500,
      },
      recentChecks: [
        {
          id: 'USD->CHF:dynamic',
          sourceCurrency: 'USD',
          targetCurrency: 'CHF',
          plannedSpendTarget: 6500,
          feeMode: 'dynamic',
          winner: 'B',
          savingsSource: 80,
          checkedAt: '2026-12-06T00:00:00Z',
        },
      ],
    });

    assert.ok(store.has(PERSISTENCE_STORAGE_KEY));
    const reloaded = loadSavedAppState(defInput, BANK_TEMPLATES[0]);
    assert.equal(reloaded.theme, 'light');
    assert.equal(reloaded.input.sourceCurrency, 'USD');
    assert.equal(reloaded.input.targetCurrency, 'CHF');
    assert.equal(reloaded.input.plannedSpendTarget, 6500);
    assert.equal(reloaded.recentChecks.length, 1);
    assert.equal(reloaded.recentChecks[0].id, 'USD->CHF:dynamic');
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
