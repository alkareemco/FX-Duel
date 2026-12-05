import {
  KC_FED_2026_COUNTRIES,
  KC_FED_2026_REPORT_URL,
} from '../data/cardInterchangeData';
import type {
  CardTierType,
  CountryInterchangeRecord,
  CurrencyCode,
  MerchantSectorType,
  ResolvedCardBenchmark,
} from '../types/fx';

const APAC_CURRENCIES = new Set([
  'AUD', 'NZD', 'HKD', 'SGD', 'IDR', 'MYR', 'JPY', 'CNY', 'CNH',
  'KRW', 'TWD', 'THB', 'PHP', 'VND', 'INR', 'BDT', 'PKR', 'LKR', 'MOP',
]);

export function findCountryInterchangeRecord(
  currencyCode: CurrencyCode,
): CountryInterchangeRecord | null {
  const upper = currencyCode.toUpperCase();
  const exactPrimary = KC_FED_2026_COUNTRIES.find(
    (c) => c.currencyCode.toUpperCase() === upper,
  );
  if (exactPrimary) return exactPrimary;

  const mappedMatch = KC_FED_2026_COUNTRIES.find((c) =>
    c.mappedCurrencies.some((m) => m.toUpperCase() === upper),
  );
  return mappedMatch ?? null;
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function computeDebitPercent(
  record: CountryInterchangeRecord,
): number | null {
  const { regulatedCents, mcCents, visaCents, domesticCents } =
    record.debit40UsdCents;

  if (typeof regulatedCents === 'number' && Number.isFinite(regulatedCents)) {
    return round2(regulatedCents / 40);
  }

  const networkCents = [mcCents, visaCents].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  if (networkCents.length > 0) {
    const avgCents =
      networkCents.reduce((sum, n) => sum + n, 0) / networkCents.length;
    return round2(avgCents / 40);
  }

  if (typeof domesticCents === 'number' && Number.isFinite(domesticCents)) {
    return round2(domesticCents / 40);
  }

  return null;
}

export function computeCreditPercent(
  record: CountryInterchangeRecord,
  sector: MerchantSectorType,
  isPremium: boolean,
): number | null {
  const sectorRates = record.credit[sector];
  const hasAnySectorData = Object.values(sectorRates).some(
    (v) => typeof v === 'number' && Number.isFinite(v),
  );
  const rates = hasAnySectorData ? sectorRates : record.credit.retail;

  if (isPremium) {
    const premVals = [rates.mcPremium, rates.visaPremium].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    );
    if (premVals.length > 0) {
      return round2(
        premVals.reduce((s, v) => s + v, 0) / premVals.length,
      );
    }
  }

  if (typeof rates.regulated === 'number' && Number.isFinite(rates.regulated)) {
    return round2(rates.regulated);
  }

  const stdVals = [rates.mcNoPremium, rates.visaNoPremium].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  if (stdVals.length > 0) {
    return round2(
      stdVals.reduce((s, v) => s + v, 0) / stdVals.length,
    );
  }

  return null;
}

export function getSuggestedCardFxPercent(
  cardTier: CardTierType,
  isCrossBorder: boolean,
): number {
  if (!isCrossBorder) return 0;
  switch (cardTier) {
    case 'debit':
      return 0.5;
    case 'credit':
      return 1.95;
    case 'premium':
      return 2.5;
  }
}

export function getSectorLabel(sector: MerchantSectorType): string {
  switch (sector) {
    case 'retail':
      return 'Retail';
    case 'ecomm':
      return 'E-Comm';
    case 'grocery':
      return 'Grocery';
    case 'gas':
      return 'SPBU';
  }
}

export function resolveCardBenchmark(
  sourceCurrency: CurrencyCode,
  targetCurrency: CurrencyCode,
  cardTier: CardTierType = 'credit',
  sector: MerchantSectorType = 'retail',
): ResolvedCardBenchmark {
  const src = sourceCurrency.toUpperCase();
  const tgt = targetCurrency.toUpperCase();
  const isCrossBorder = src !== tgt;
  const suggestedCardFxPercent = getSuggestedCardFxPercent(cardTier, isCrossBorder);

  const record = findCountryInterchangeRecord(tgt);

  if (record) {
    const domesticDebitPercent = computeDebitPercent(record);
    const domesticCreditPercent = computeCreditPercent(record, sector, false);
    const domesticPremiumPercent = computeCreditPercent(record, sector, true);

    let crossBorderCreditPercent: number | null = null;
    if (isCrossBorder) {
      if (record.currencyCode === 'AUD') {
        crossBorderCreditPercent = APAC_CURRENCIES.has(src)
          ? cardTier === 'premium'
            ? 2.02
            : 1.22
          : cardTier === 'premium'
            ? 1.98
            : 1.1;
      } else if (record.currencyCode === 'USD') {
        crossBorderCreditPercent = cardTier === 'premium' ? 1.98 : 1.1;
      } else if (record.currencyCode === 'CAD') {
        crossBorderCreditPercent = cardTier === 'premium' ? 1.97 : 1.1;
      } else if (record.currencyCode === 'EUR' || record.currencyCode === 'GBP') {
        crossBorderCreditPercent = cardTier === 'debit' ? 1.15 : 1.5;
      }
    }

    let spreadPercent: number;
    if (cardTier === 'debit') {
      spreadPercent = domesticDebitPercent ?? domesticCreditPercent ?? 0.35;
    } else if (cardTier === 'premium') {
      spreadPercent = domesticPremiumPercent ?? domesticCreditPercent ?? 1.5;
    } else {
      spreadPercent = domesticCreditPercent ?? domesticDebitPercent ?? 0.6;
    }

    const tierLabel =
      cardTier === 'debit' ? 'Debit' : cardTier === 'premium' ? 'Premium' : 'Kredit';

    return {
      matchedCurrency: tgt,
      countryName: record.countryName,
      isDirectCountryMatch: true,
      isCrossBorder,
      cardTier,
      sector,
      spreadPercent: Number(spreadPercent.toFixed(2)),
      suggestedCardFxPercent,
      domesticDebitPercent,
      domesticCreditPercent,
      domesticPremiumPercent,
      crossBorderCreditPercent,
      basisLabel: `KC Fed 2026 · ${record.countryName} ${tierLabel} (${getSectorLabel(sector)})`,
      crawledNote:
        isCrossBorder && record.crossBorderNote
          ? `${record.crawledSummary} ${record.crossBorderNote}`
          : record.crawledSummary,
      sourceLabel: record.sourceLabel,
      sourceUrl: record.sourceUrl,
      record,
    };
  }

  // Fallback for currencies not among the 35 domestic KC Fed countries (e.g. HKD, SGD, IDR, THB, KRW):
  // Uses crawled Visa APAC Intra-Regional / Inter-Regional schedule from visa.com.au & usa.visa.com
  const isTargetApac = APAC_CURRENCIES.has(tgt);
  const isSourceApac = APAC_CURRENCIES.has(src);
  const useApacSchedule = isTargetApac && isSourceApac;

  const fallbackDebit = 0.35;
  const fallbackCredit = useApacSchedule ? 1.22 : 1.1;
  const fallbackPremium = useApacSchedule ? 1.88 : 1.85;

  const spreadPercent =
    cardTier === 'debit'
      ? fallbackDebit
      : cardTier === 'premium'
        ? fallbackPremium
        : fallbackCredit;

  const scheduleName = useApacSchedule
    ? 'Visa APAC Intra-Regional'
    : 'Visa Inter-Regional';

  return {
    matchedCurrency: tgt,
    countryName: tgt,
    isDirectCountryMatch: false,
    isCrossBorder,
    cardTier,
    sector,
    spreadPercent,
    suggestedCardFxPercent,
    domesticDebitPercent: fallbackDebit,
    domesticCreditPercent: fallbackCredit,
    domesticPremiumPercent: fallbackPremium,
    crossBorderCreditPercent: fallbackCredit,
    basisLabel: `${scheduleName} (${tgt})`,
    crawledNote: `${tgt} tidak termasuk dalam 35 yurisdiksi tabel domestik KC Fed 2026. Menggunakan jadwal resmi ${scheduleName} hasil crawl (${fallbackCredit.toFixed(2)}% Classic, ${fallbackPremium.toFixed(2)}% Premium, ~${fallbackDebit.toFixed(2)}% Debit).`,
    sourceLabel: 'Visa Cross-Border Schedule',
    sourceUrl: useApacSchedule
      ? 'https://www.visa.com.au/about-visa/ap-intra-regional-interchange.html'
      : KC_FED_2026_REPORT_URL,
    record: null,
  };
}
