import { WORLD_CURRENCIES, WORLD_CURRENCY_MAP } from '../data/worldCurrencies';
import type { CurrencyCode, CurrencyMeta } from '../types/fx';

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = WORLD_CURRENCIES;

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyMeta> = WORLD_CURRENCY_MAP;

export const FALLBACK_USD_RATES: Record<CurrencyCode, number> = WORLD_CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = item.fallbackPerUsd;
    return acc;
  },
  {} as Record<CurrencyCode, number>,
);

export function getCurrencyMeta(currency: CurrencyCode): CurrencyMeta | undefined {
  return WORLD_CURRENCY_MAP[currency.toUpperCase()];
}

export function getCurrencyDecimals(currency: CurrencyCode): 0 | 2 | 3 {
  return getCurrencyMeta(currency)?.decimals ?? 2;
}

export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; includeCode?: boolean },
): string {
  if (!Number.isFinite(amount)) {
    return '∞';
  }

  const upperCode = currency.toUpperCase();
  const decimals = getCurrencyDecimals(upperCode);
  const safeAmount = Math.abs(amount) < 1e-9 ? 0 : amount;

  if (options?.compact && Math.abs(safeAmount) >= 10_000) {
    const compactFormatted = new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(safeAmount);
    return options?.includeCode === false
      ? compactFormatted
      : `${compactFormatted} ${upperCode}`;
  }

  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);

  return options?.includeCode === false ? formattedNumber : `${formattedNumber} ${upperCode}`;
}

export function formatExchangeRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) {
    return '—';
  }
  let fractionDigits = 4;
  if (rate < 0.001) {
    fractionDigits = 6;
  } else if (rate < 0.05) {
    fractionDigits = 5;
  } else if (rate >= 1000) {
    fractionDigits = 0;
  } else if (rate >= 100) {
    fractionDigits = 2;
  }

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(rate);
}

export function formatPercent(value: number, fractionDigits = 2): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)}%`;
}

export function getCrossRateFallback(
  source: CurrencyCode,
  target: CurrencyCode,
  usdRates?: Record<string, number>,
): number {
  const s = source.toUpperCase();
  const t = target.toUpperCase();
  if (s === t) return 1;
  const sourcePerUsd = usdRates?.[s] ?? FALLBACK_USD_RATES[s];
  const targetPerUsd = usdRates?.[t] ?? FALLBACK_USD_RATES[t];
  if (!sourcePerUsd || !targetPerUsd || sourcePerUsd <= 0 || targetPerUsd <= 0) {
    return 1;
  }
  return targetPerUsd / sourcePerUsd;
}
