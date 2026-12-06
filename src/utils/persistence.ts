import type { BankTemplate } from '../types/fx';
import type {
  CurrencyCode,
  FxCalculatorInput,
  WinnerSide,
} from '../types/fx';
import type { AppTabId } from '../components/FloatingBottomDock';

export const PERSISTENCE_STORAGE_KEY = 'fx_duel_saved_state_v1';

export interface RecentCheckEntry {
  id: string;
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  plannedSpendTarget: number;
  feeMode: 'flat' | 'dynamic';
  winner: WinnerSide;
  savingsSource: number;
  checkedAt: string;
}

export interface PersistedAppState {
  version: 1;
  theme: 'dark' | 'light';
  activeTab: AppTabId;
  activeTemplateId: string | null;
  manualRateEnabled: boolean;
  manualRateValue: number;
  input: FxCalculatorInput;
  recentChecks: RecentCheckEntry[];
}

const VALID_TABS: ReadonlySet<string> = new Set([
  'duel',
  'hot',
  'belanja',
  'tier',
  'living',
]);

export function loadSavedAppState(
  defaultInput: FxCalculatorInput,
  defaultTemplate: BankTemplate,
): PersistedAppState {
  const defaults: PersistedAppState = {
    version: 1,
    theme: 'dark',
    activeTab: 'duel',
    activeTemplateId: defaultTemplate.id,
    manualRateEnabled: false,
    manualRateValue: defaultInput.sourceToTargetRate,
    input: defaultInput,
    recentChecks: [],
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(PERSISTENCE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.input) {
      return defaults;
    }

    const src =
      typeof parsed.input.sourceCurrency === 'string' &&
      parsed.input.sourceCurrency.trim().length >= 3
        ? parsed.input.sourceCurrency.toUpperCase()
        : defaultInput.sourceCurrency;

    const tgt =
      typeof parsed.input.targetCurrency === 'string' &&
      parsed.input.targetCurrency.trim().length >= 3
        ? parsed.input.targetCurrency.toUpperCase()
        : defaultInput.targetCurrency;

    const safeRate =
      typeof parsed.input.sourceToTargetRate === 'number' &&
      Number.isFinite(parsed.input.sourceToTargetRate) &&
      parsed.input.sourceToTargetRate > 0
        ? parsed.input.sourceToTargetRate
        : defaultInput.sourceToTargetRate;

    const safeSpend =
      typeof parsed.input.plannedSpendTarget === 'number' &&
      Number.isFinite(parsed.input.plannedSpendTarget) &&
      parsed.input.plannedSpendTarget >= 0
        ? parsed.input.plannedSpendTarget
        : defaultInput.plannedSpendTarget;

    const safeTheme = parsed.theme === 'light' ? 'light' : 'dark';
    const safeTab: AppTabId =
      typeof parsed.activeTab === 'string' && VALID_TABS.has(parsed.activeTab)
        ? (parsed.activeTab as AppTabId)
        : 'duel';

    const mergedInput: FxCalculatorInput = {
      sourceCurrency: src,
      targetCurrency: tgt,
      sourceToTargetRate: safeRate,
      plannedSpendTarget: safeSpend,
      numTransactions: 1,
      optionA: {
        ...defaultInput.optionA,
        ...(parsed.input.optionA ?? {}),
      },
      optionB: {
        ...defaultInput.optionB,
        ...(parsed.input.optionB ?? {}),
      },
    };

    const recentChecks = Array.isArray(parsed.recentChecks)
      ? parsed.recentChecks
          .filter(
            (r): r is RecentCheckEntry =>
              Boolean(r) &&
              typeof r.sourceCurrency === 'string' &&
              typeof r.targetCurrency === 'string' &&
              typeof r.plannedSpendTarget === 'number',
          )
          .slice(0, 6)
      : [];

    return {
      version: 1,
      theme: safeTheme,
      activeTab: safeTab,
      activeTemplateId:
        typeof parsed.activeTemplateId === 'string'
          ? parsed.activeTemplateId
          : null,
      manualRateEnabled: Boolean(parsed.manualRateEnabled),
      manualRateValue:
        typeof parsed.manualRateValue === 'number' &&
        Number.isFinite(parsed.manualRateValue) &&
        parsed.manualRateValue > 0
          ? parsed.manualRateValue
          : safeRate,
      input: mergedInput,
      recentChecks,
    };
  } catch {
    return defaults;
  }
}

export function saveAppState(state: PersistedAppState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(PERSISTENCE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function pushRecentCheck(
  existing: RecentCheckEntry[],
  entry: Omit<RecentCheckEntry, 'id' | 'checkedAt'>,
  maxItems = 5,
): RecentCheckEntry[] {
  const src = entry.sourceCurrency.toUpperCase();
  const tgt = entry.targetCurrency.toUpperCase();
  const id = `${src}->${tgt}:${entry.feeMode}`;
  const now = new Date().toISOString();

  const nextItem: RecentCheckEntry = {
    ...entry,
    sourceCurrency: src,
    targetCurrency: tgt,
    id,
    checkedAt: now,
  };

  const filtered = existing.filter((item) => item.id !== id);
  return [nextItem, ...filtered].slice(0, maxItems);
}
