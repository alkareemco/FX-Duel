export type CurrencyCode = string;

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  country: string;
  symbol: string;
  decimals: 0 | 2 | 3;
  fallbackPerUsd: number;
}

export type CardTierType = 'debit' | 'credit' | 'premium';

export type MerchantSectorType = 'retail' | 'ecomm' | 'grocery' | 'gas';

export interface OptionAInput {
  fixedFeeA: number;
  cardFxFeePercent: number;
  networkSpreadPercent: number;
  weekendMarkupEnabled: boolean;
  cardTier?: CardTierType;
  merchantSector?: MerchantSectorType;
  autoInterchange?: boolean;
}

export type FeeModelMode = 'flat' | 'dynamic';
export type DynamicFeeSource = 'wise_live' | 'manual_quotes';
export type WisePayInPreference = 'bank' | 'card';

export interface DynamicQuotePair {
  spend1Target: number;
  fee1Source: number;
  spend2Target: number;
  fee2Source: number;
}

export interface OptionBInput {
  fixedFeeB: number;
  convertSpreadPercent: number;
  feeMode?: FeeModelMode;
  dynamicSource?: DynamicFeeSource;
  wisePayInGroup?: WisePayInPreference;
  dynamicQuotes?: DynamicQuotePair;
}

export interface FxCalculatorInput {
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  sourceToTargetRate: number;
  optionA: OptionAInput;
  optionB: OptionBInput;
  plannedSpendTarget: number;
  numTransactions: number;
}

export type BreakevenRegime =
  | 'CROSSOVER_B_WINS_ABOVE'
  | 'OPTION_B_ALWAYS'
  | 'OPTION_A_ALWAYS'
  | 'CROSSOVER_A_WINS_ABOVE'
  | 'IDENTICAL';

export type WinnerSide = 'A' | 'B' | 'TIE';

export interface OptionEvaluation {
  principalSource: number;
  fixedFeeSource: number;
  variableFeeSource: number;
  totalFeeSource: number;
  totalFeeTarget: number;
  totalCostSource: number;
  effectiveTargetToSourceRate: number;
  effectiveSourceToTargetRate: number;
  effectiveMarkupPercent: number;
  feePerTransactionSource: number;
}

export interface SpendSimulationResult {
  spendTarget: number;
  numTransactions: number;
  avgSpendPerTxTarget: number;
  optionA: OptionEvaluation;
  optionB: OptionEvaluation;
  winner: WinnerSide;
  savingsSource: number;
  savingsTarget: number;
}

export interface TierRow {
  label: string;
  multiplierLabel: string;
  isBreakevenTier: boolean;
  spendTarget: number;
  principalSource: number;
  feeASource: number;
  feeBSource: number;
  netValueATarget: number;
  netValueBTarget: number;
  savingsSource: number;
  winner: WinnerSide;
}

export interface FxCalculationResult {
  rA: number;
  rB: number;
  rAPercent: number;
  rBPercent: number;
  weekendMarkupPercent: number;
  sourceToTargetRate: number;
  targetToSourceRate: number;
  regime: BreakevenRegime;
  breakevenSource: number;
  breakevenTarget: number;
  simulation: SpendSimulationResult;
  tiers: TierRow[];
  tierBasisLabel: 'breakeven' | 'planned';
}

export interface BankTemplate {
  id: string;
  bankLabel: string;
  title: string;
  description: string;
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  optionA: OptionAInput;
  optionB: OptionBInput;
  defaultPlannedSpendTarget: number;
}

export type RateProviderSource = 'frankfurter' | 'fawazahmed0' | 'fallback';

export interface LiveRateSnapshot {
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  sourceToTargetRate: number;
  targetToSourceRate: number;
  provider: RateProviderSource;
  providerLabel: string;
  dateString: string;
  fetchedAt: string;
}

export interface DailyMoverItem {
  code: CurrencyCode;
  name: string;
  country: string;
  ratePerUsd: number;
  prevRatePerUsd: number;
  usdValueChangePercent: number; // positive = currency strengthened vs USD, negative = weakened/dropped vs USD
}

export interface DailyMoversResult {
  topRisers: DailyMoverItem[];
  topFallers: DailyMoverItem[];
  latestDate: string;
  previousDate: string;
  providerLabel: string;
}

export type LivingStatus = 'lega' | 'balanced' | 'tight' | 'warning';

export interface CountryCostProfile {
  currencyCode: CurrencyCode;
  countryName: string;
  cityReference: string;
  wageLabel: string;
  monthlyWageLocal: number;
  monthlyRentLocal: number;
  monthlyDailyNeedsLocal: number;
  status: LivingStatus;
  headline: string;
  warningOrInsight: string;
}

export interface CreditSectorRates {
  regulated?: number;
  mcNoPremium?: number;
  mcPremium?: number;
  visaNoPremium?: number;
  visaPremium?: number;
}

export interface Debit40UsdRates {
  regulatedCents?: number;
  mcCents?: number;
  visaCents?: number;
  domesticCents?: number;
}

export interface CountryInterchangeRecord {
  id: string;
  countryName: string;
  region: string;
  currencyCode: CurrencyCode;
  mappedCurrencies: CurrencyCode[];
  creditTxPerCapita?: number;
  debitTxPerCapita?: number;
  combinedTxFlag?: boolean;
  zeroDomesticDebitFlag?: boolean;
  credit: {
    retail: CreditSectorRates;
    ecomm: CreditSectorRates;
    grocery: CreditSectorRates;
    gas: CreditSectorRates;
  };
  debit40UsdCents: Debit40UsdRates;
  crawledSummary: string;
  crossBorderNote?: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface CrawledSourceEntry {
  url: string;
  region: string;
  category: 'Interchange' | 'Transaksi' | 'Kurs';
  title: string;
  status: 'verified' | 'blocked_or_moved';
  extractedHighlight: string;
}

export interface ResolvedCardBenchmark {
  matchedCurrency: CurrencyCode;
  countryName: string;
  isDirectCountryMatch: boolean;
  isCrossBorder: boolean;
  cardTier: CardTierType;
  sector: MerchantSectorType;
  spreadPercent: number;
  suggestedCardFxPercent: number;
  domesticDebitPercent: number | null;
  domesticCreditPercent: number | null;
  domesticPremiumPercent: number | null;
  crossBorderCreditPercent: number | null;
  basisLabel: string;
  crawledNote: string;
  sourceLabel: string;
  sourceUrl: string;
  record: CountryInterchangeRecord | null;
}

