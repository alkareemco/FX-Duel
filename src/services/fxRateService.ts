import { WORLD_CURRENCIES, WORLD_CURRENCY_MAP } from '../data/worldCurrencies';
import type {
  CurrencyCode,
  DailyMoverItem,
  DailyMoversResult,
  LiveRateSnapshot,
  RateProviderSource,
} from '../types/fx';
import { FALLBACK_USD_RATES, getCrossRateFallback } from '../utils/currencies';

interface FrankfurterResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

export interface UsdRatesSnapshot {
  rates: Record<string, number>; // currency code (UPPERCASE) -> units per 1 USD
  dateString: string;
  provider: RateProviderSource;
  providerLabel: string;
  fetchedAt: string;
}

const pairRateCache = new Map<string, { data: LiveRateSnapshot; cachedAtMs: number }>();
let usdRatesCache: { data: UsdRatesSnapshot; cachedAtMs: number } | null = null;
let moversCache: { data: DailyMoversResult; cachedAtMs: number } | null = null;

const CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    const now = new Date();
    now.setUTCDate(now.getUTCDate() + deltaDays);
    return now.toISOString().slice(0, 10);
  }
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

async function fetchFrankfurterLatestUsd(): Promise<{
  rates: Record<string, number>;
  date: string;
} | null> {
  try {
    const resp = await fetchWithTimeout('https://api.frankfurter.dev/v1/latest?base=USD');
    if (!resp.ok) return null;
    const json = (await resp.json()) as FrankfurterResponse;
    if (!json.rates) return null;
    const normalized: Record<string, number> = { USD: 1 };
    for (const [k, v] of Object.entries(json.rates)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        normalized[k.toUpperCase()] = v;
      }
    }
    return {
      rates: normalized,
      date: json.date || new Date().toISOString().slice(0, 10),
    };
  } catch {
    return null;
  }
}

async function fetchFawazahmed0UsdByTag(
  tag: string,
): Promise<{ rates: Record<string, number>; date: string } | null> {
  const url = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${encodeURIComponent(tag)}/v1/currencies/usd.json`;
  try {
    const resp = await fetchWithTimeout(url);
    if (!resp.ok) return null;
    const json = (await resp.json()) as Record<string, unknown>;
    const usdMap = json.usd as Record<string, number> | undefined;
    if (!usdMap) return null;
    const normalized: Record<string, number> = { USD: 1 };
    for (const [k, v] of Object.entries(usdMap)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        normalized[k.toUpperCase()] = v;
      }
    }
    return {
      rates: normalized,
      date:
        typeof json.date === 'string'
          ? json.date
          : new Date().toISOString().slice(0, 10),
    };
  } catch {
    return null;
  }
}

async function fetchPublishedFawazahmed0DateTags(): Promise<string[]> {
  try {
    const resp = await fetchWithTimeout(
      'https://data.jsdelivr.com/v1/packages/npm/@fawazahmed0/currency-api',
    );
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      tags?: Record<string, string>;
    };
    if (!json.tags) return [];
    return Object.keys(json.tags)
      .filter((tag) => /^\d{4}-\d{2}-\d{2}$/.test(tag))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * Fetches full worldwide USD-based exchange rates covering 155+ sovereign currencies
 * (Fawazahmed0 full world coverage overlaid with authoritative Frankfurter ECB rates).
 */
export async function fetchAllUsdRates(options?: {
  forceRefresh?: boolean;
}): Promise<UsdRatesSnapshot> {
  if (
    !options?.forceRefresh &&
    usdRatesCache &&
    Date.now() - usdRatesCache.cachedAtMs < CACHE_TTL_MS
  ) {
    return usdRatesCache.data;
  }

  const [frankfurter, fawaz] = await Promise.all([
    fetchFrankfurterLatestUsd(),
    fetchFawazahmed0UsdByTag('latest'),
  ]);

  if (frankfurter || fawaz) {
    const merged: Record<string, number> = { ...FALLBACK_USD_RATES, USD: 1 };
    if (fawaz) {
      Object.assign(merged, fawaz.rates);
    }
    if (frankfurter) {
      Object.assign(merged, frankfurter.rates);
    }

    const provider: RateProviderSource = frankfurter ? 'frankfurter' : 'fawazahmed0';
    const providerLabel =
      frankfurter && fawaz
        ? 'Frankfurter ECB + Fawazahmed0 Global'
        : frankfurter
          ? 'Frankfurter (ECB)'
          : 'Fawazahmed0 Global FX';

    const snapshot: UsdRatesSnapshot = {
      rates: merged,
      dateString: frankfurter?.date || fawaz?.date || new Date().toISOString().slice(0, 10),
      provider,
      providerLabel,
      fetchedAt: new Date().toISOString(),
    };
    usdRatesCache = { data: snapshot, cachedAtMs: Date.now() };
    return snapshot;
  }

  return {
    rates: { ...FALLBACK_USD_RATES, USD: 1 },
    dateString: new Date().toISOString().slice(0, 10),
    provider: 'fallback',
    providerLabel: 'Offline Reference Rate',
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchLiveExchangeRate(
  source: CurrencyCode,
  target: CurrencyCode,
  options?: { forceRefresh?: boolean },
): Promise<LiveRateSnapshot> {
  const s = source.toUpperCase();
  const t = target.toUpperCase();

  if (s === t) {
    return {
      sourceCurrency: s,
      targetCurrency: t,
      sourceToTargetRate: 1,
      targetToSourceRate: 1,
      provider: 'frankfurter',
      providerLabel: '1:1 Parity',
      dateString: new Date().toISOString().slice(0, 10),
      fetchedAt: new Date().toISOString(),
    };
  }

  const cacheKey = `${s}->${t}`;
  const cached = pairRateCache.get(cacheKey);
  if (
    !options?.forceRefresh &&
    cached &&
    Date.now() - cached.cachedAtMs < CACHE_TTL_MS
  ) {
    return cached.data;
  }

  // Try Frankfurter directly first when both currencies are ECB-supported
  const [frankfurter, fawaz] = await Promise.all([
    fetchFrankfurterLatestUsd(),
    fetchFawazahmed0UsdByTag('latest'),
  ]);

  if (frankfurter) {
    const sRate = s === 'USD' ? 1 : frankfurter.rates[s];
    const tRate = t === 'USD' ? 1 : frankfurter.rates[t];
    if (sRate && tRate && sRate > 0 && tRate > 0) {
      const rate = tRate / sRate;
      const snap: LiveRateSnapshot = {
        sourceCurrency: s,
        targetCurrency: t,
        sourceToTargetRate: rate,
        targetToSourceRate: 1 / rate,
        provider: 'frankfurter',
        providerLabel: 'Frankfurter (ECB)',
        dateString: frankfurter.date,
        fetchedAt: new Date().toISOString(),
      };
      pairRateCache.set(cacheKey, { data: snap, cachedAtMs: Date.now() });
      return snap;
    }
  }

  if (fawaz) {
    const sRate = s === 'USD' ? 1 : fawaz.rates[s];
    const tRate = t === 'USD' ? 1 : fawaz.rates[t];
    if (sRate && tRate && sRate > 0 && tRate > 0) {
      const rate = tRate / sRate;
      const snap: LiveRateSnapshot = {
        sourceCurrency: s,
        targetCurrency: t,
        sourceToTargetRate: rate,
        targetToSourceRate: 1 / rate,
        provider: 'fawazahmed0',
        providerLabel: 'Fawazahmed0 Global FX',
        dateString: fawaz.date,
        fetchedAt: new Date().toISOString(),
      };
      pairRateCache.set(cacheKey, { data: snap, cachedAtMs: Date.now() });
      return snap;
    }
  }

  const fallbackRate = getCrossRateFallback(s, t);
  return {
    sourceCurrency: s,
    targetCurrency: t,
    sourceToTargetRate: fallbackRate,
    targetToSourceRate: 1 / fallbackRate,
    provider: 'fallback',
    providerLabel: 'Offline Reference Rate',
    dateString: new Date().toISOString().slice(0, 10),
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Computes real daily FX gainers & losers vs USD across sovereign world currencies
 * by comparing today's live USD rates against the previous trading day's published snapshot.
 */
export async function fetchDailyFxMovers(options?: {
  forceRefresh?: boolean;
}): Promise<DailyMoversResult | null> {
  if (
    !options?.forceRefresh &&
    moversCache &&
    Date.now() - moversCache.cachedAtMs < CACHE_TTL_MS
  ) {
    return moversCache.data;
  }

  const [latestFawaz, publishedTags] = await Promise.all([
    fetchFawazahmed0UsdByTag('latest'),
    fetchPublishedFawazahmed0DateTags(),
  ]);
  if (latestFawaz) {
    const candidateTags = publishedTags
      .filter((t) => t !== latestFawaz.date)
      .slice(0, 3);

    for (const candidateDate of candidateTags) {
      const prevFawaz = await fetchFawazahmed0UsdByTag(candidateDate);
      if (!prevFawaz || prevFawaz.date === latestFawaz.date) {
        continue;
      }

      const items: DailyMoverItem[] = [];
      for (const meta of WORLD_CURRENCIES) {
        if (meta.code === 'USD') continue;
        const currPerUsd = latestFawaz.rates[meta.code];
        const prevPerUsd = prevFawaz.rates[meta.code];
        if (!currPerUsd || !prevPerUsd || currPerUsd <= 0 || prevPerUsd <= 0) {
          continue;
        }
        // Positive = currency strengthened vs USD (fewer units needed per 1 USD)
        const pctChange = (prevPerUsd / currPerUsd - 1) * 100;
        // Filter extreme redenomination / stale data artifacts (>45% single-day anomaly)
        if (!Number.isFinite(pctChange) || Math.abs(pctChange) > 45 || Math.abs(pctChange) < 1e-6) {
          continue;
        }
        items.push({
          code: meta.code,
          name: meta.name,
          country: meta.country,
          ratePerUsd: currPerUsd,
          prevRatePerUsd: prevPerUsd,
          usdValueChangePercent: pctChange,
        });
      }

      if (items.length >= 6) {
        const sortedDesc = [...items].sort(
          (a, b) => b.usdValueChangePercent - a.usdValueChangePercent,
        );
        const sortedAsc = [...items].sort(
          (a, b) => a.usdValueChangePercent - b.usdValueChangePercent,
        );

        const result: DailyMoversResult = {
          topRisers: sortedDesc.slice(0, 6),
          topFallers: sortedAsc.slice(0, 6),
          latestDate: latestFawaz.date,
          previousDate: prevFawaz.date,
          providerLabel: 'Fawazahmed0 Daily Snapshot',
        };
        moversCache = { data: result, cachedAtMs: Date.now() };
        return result;
      }
    }
  }

  // Fallback to Frankfurter 2-day ECB comparison if CDN is unreachable
  try {
    const latestFrank = await fetchFrankfurterLatestUsd();
    if (!latestFrank) return null;
    const startDate = shiftIsoDate(latestFrank.date, -5);
    const tsResp = await fetchWithTimeout(
      `https://api.frankfurter.dev/v1/${startDate}..${latestFrank.date}?base=USD`,
    );
    if (!tsResp.ok) return null;
    const tsJson = (await tsResp.json()) as {
      rates?: Record<string, Record<string, number>>;
    };
    if (!tsJson.rates) return null;
    const dates = Object.keys(tsJson.rates).sort();
    if (dates.length < 2) return null;

    const prevDate = dates[dates.length - 2];
    const latestDate = dates[dates.length - 1];
    const prevRates = tsJson.rates[prevDate];
    const currRates = tsJson.rates[latestDate];

    const items: DailyMoverItem[] = [];
    for (const [code, currPerUsd] of Object.entries(currRates)) {
      const upper = code.toUpperCase();
      const meta = WORLD_CURRENCY_MAP[upper];
      const prevPerUsd = prevRates[code];
      if (!meta || !currPerUsd || !prevPerUsd || currPerUsd <= 0 || prevPerUsd <= 0) {
        continue;
      }
      const pctChange = (prevPerUsd / currPerUsd - 1) * 100;
      if (!Number.isFinite(pctChange)) continue;
      items.push({
        code: upper,
        name: meta.name,
        country: meta.country,
        ratePerUsd: currPerUsd,
        prevRatePerUsd: prevPerUsd,
        usdValueChangePercent: pctChange,
      });
    }

    const sortedDesc = [...items].sort(
      (a, b) => b.usdValueChangePercent - a.usdValueChangePercent,
    );
    const sortedAsc = [...items].sort(
      (a, b) => a.usdValueChangePercent - b.usdValueChangePercent,
    );

    const result: DailyMoversResult = {
      topRisers: sortedDesc.slice(0, 6),
      topFallers: sortedAsc.slice(0, 6),
      latestDate,
      previousDate: prevDate,
      providerLabel: 'Frankfurter (ECB) Daily Change',
    };
    moversCache = { data: result, cachedAtMs: Date.now() };
    return result;
  } catch {
    return null;
  }
}
