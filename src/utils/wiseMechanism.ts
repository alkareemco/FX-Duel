export type WisePayInGroup = 'bank' | 'card';

function calibrateLinearWiseSchedule(
  spend1Target: number,
  fee1Source: number,
  spend2Target: number,
  fee2Source: number,
  sourceToTargetRate: number,
): { fixedFeeB: number; convertSpreadPercent: number } {
  const rate =
    Number.isFinite(sourceToTargetRate) && sourceToTargetRate > 0
      ? sourceToTargetRate
      : 1;
  const s1 = Number.isFinite(spend1Target) && spend1Target > 0 ? spend1Target : 0;
  const f1 = Number.isFinite(fee1Source) && fee1Source > 0 ? fee1Source : 0;
  const s2 = Number.isFinite(spend2Target) && spend2Target > 0 ? spend2Target : 0;
  const f2 = Number.isFinite(fee2Source) && fee2Source > 0 ? fee2Source : 0;

  const p1 = s1 / rate;
  const p2 = s2 / rate;
  if (p1 <= 1e-9) return { fixedFeeB: 0, convertSpreadPercent: 0 };

  const effPct1 = (f1 / p1) * 100;
  if (p2 <= 1e-9 || Math.abs(p1 - p2) <= 1e-9) {
    return {
      fixedFeeB: 0,
      convertSpreadPercent: Number(effPct1.toFixed(4)),
    };
  }

  const [lowP, lowF, highP, highF] =
    p1 < p2 ? [p1, f1, p2, f2] : [p2, f2, p1, f1];
  const rawSlope = (highF - lowF) / (highP - lowP);
  if (!Number.isFinite(rawSlope) || rawSlope <= 0) {
    return {
      fixedFeeB: Number(((lowF + highF) / 2).toFixed(2)),
      convertSpreadPercent: 0,
    };
  }

  const rawFixed = highF - rawSlope * highP;
  if (rawFixed < 0) {
    return {
      fixedFeeB: 0,
      convertSpreadPercent: Number(effPct1.toFixed(4)),
    };
  }

  return {
    fixedFeeB: Number(rawFixed.toFixed(2)),
    convertSpreadPercent: Number((rawSlope * 100).toFixed(4)),
  };
}

export interface WisePaymentOptionSummary {
  payIn: string;
  payInLabel: string;
  payInFeeSource: number;
  transferwiseFeeSource: number;
  totalFeeSource: number;
  effectivePercent: number;
  estimatedDelivery: string;
  sourceAmount: number;
  targetAmount: number;
}

export interface WiseMechanismResult {
  supported: boolean;
  source: 'wise_live' | 'fallback_estimate';
  sourceCurrency: string;
  targetCurrency: string;
  payInGroup: WisePayInGroup;
  payInCode: string;
  payInLabel: string;
  wiseRate: number;
  fixedFeeB: number;
  convertSpreadPercent: number;
  fixedPayInSource: number;
  fixedWiseSource: number;
  activeSpendTarget: number;
  activeQuoteTotalFeeSource: number;
  activeQuoteEffectivePercent: number;
  estimatedDelivery: string;
  hasCardAlternative: boolean;
  cardQuoteTotalFeeSource: number | null;
  lowAnchorTarget: number;
  lowAnchorFeeSource: number;
  highAnchorTarget: number;
  highAnchorFeeSource: number;
  volumeDiscountActive: boolean;
  errorMessage?: string;
}

const BANK_PAYIN_PRIORITY = [
  'PAYNOW',
  'HK_FPS_ID',
  'FAST_DIRECT_DEBIT',
  'PISP',
  'ACH',
  'BALANCE',
  'BANK_TRANSFER',
];

const CARD_PAYIN_PRIORITY = [
  'VISA_DEBIT_OR_PREPAID',
  'DEBIT',
  'CARD',
  'MC_DEBIT_OR_PREPAID',
];

export function formatWisePayInLabel(payIn: string): string {
  switch (payIn) {
    case 'HK_FPS_ID':
      return 'FPS HK';
    case 'PAYNOW':
      return 'PayNow SG';
    case 'FAST_DIRECT_DEBIT':
      return 'FAST Debit';
    case 'PISP':
      return 'Instant Bank';
    case 'ACH':
      return 'ACH Bank';
    case 'BALANCE':
      return 'Saldo Wise';
    case 'BANK_TRANSFER':
      return 'Transfer Bank';
    case 'VISA_DEBIT_OR_PREPAID':
      return 'Kartu Visa Debit';
    case 'MC_DEBIT_OR_PREPAID':
      return 'Kartu MC Debit';
    case 'DEBIT':
    case 'CARD':
      return 'Kartu Debit';
    default:
      return payIn.replace(/_/g, ' ');
  }
}

export interface RawWiseApiOption {
  payIn: string;
  disabled?: boolean;
  sourceAmount?: number;
  targetAmount?: number;
  formattedEstimatedDelivery?: string;
  fee?: {
    transferwise?: number;
    payIn?: number;
    total?: number;
  };
}

export interface RawWiseApiQuote {
  rate?: number;
  targetAmount?: number;
  paymentOptions?: RawWiseApiOption[];
  errors?: Array<{ message?: string }>;
}

export function pickWisePaymentOption(
  quote: RawWiseApiQuote,
  group: WisePayInGroup,
): WisePaymentOptionSummary | null {
  const enabled = (quote.paymentOptions ?? []).filter(
    (o) => !o.disabled && o.fee && typeof o.fee.total === 'number',
  );
  if (enabled.length === 0) return null;

  const priority =
    group === 'card' ? CARD_PAYIN_PRIORITY : BANK_PAYIN_PRIORITY;

  let chosen: RawWiseApiOption | undefined;
  for (const code of priority) {
    chosen = enabled.find((o) => o.payIn === code);
    if (chosen) break;
  }

  if (!chosen && group === 'bank') {
    chosen = enabled.find(
      (o) =>
        !o.payIn.includes('CREDIT') &&
        !o.payIn.includes('DEBIT') &&
        o.payIn !== 'CARD' &&
        o.payIn !== 'APPLE_PAY' &&
        o.payIn !== 'MAESTRO',
    );
  }

  if (!chosen && group === 'card') {
    chosen = enabled.find(
      (o) =>
        o.payIn.includes('DEBIT') ||
        o.payIn === 'CARD' ||
        o.payIn.includes('CREDIT'),
    );
  }

  if (!chosen) {
    if (group === 'card') return null;
    chosen = [...enabled].sort(
      (a, b) => (a.fee?.total ?? Infinity) - (b.fee?.total ?? Infinity),
    )[0];
  }

  const total = chosen.fee?.total ?? 0;
  const payInFee = chosen.fee?.payIn ?? 0;
  const wiseFee = chosen.fee?.transferwise ?? Math.max(0, total - payInFee);
  const srcAmt = chosen.sourceAmount ?? 0;
  const tgtAmt = chosen.targetAmount ?? quote.targetAmount ?? 0;
  const rate = quote.rate && quote.rate > 0 ? quote.rate : 1;
  const principal = tgtAmt / rate;
  const effectivePercent = principal > 0 ? (total / principal) * 100 : 0;

  return {
    payIn: chosen.payIn,
    payInLabel: formatWisePayInLabel(chosen.payIn),
    payInFeeSource: payInFee,
    transferwiseFeeSource: wiseFee,
    totalFeeSource: total,
    effectivePercent: Number(effectivePercent.toFixed(4)),
    estimatedDelivery: chosen.formattedEstimatedDelivery ?? '',
    sourceAmount: srcAmt,
    targetAmount: tgtAmt,
  };
}

export function buildWiseAnchors(
  approxTargetPerUsd: number,
  activeTarget: number,
): { lowTarget: number; highTarget: number; activeTarget: number } {
  const safePerUsd =
    Number.isFinite(approxTargetPerUsd) && approxTargetPerUsd > 0
      ? approxTargetPerUsd
      : 1;

  const roundNice = (raw: number) => {
    if (raw >= 1_000_000) return Math.round(raw / 100_000) * 100_000;
    if (raw >= 50_000) return Math.round(raw / 10_000) * 10_000;
    if (raw >= 5_000) return Math.round(raw / 500) * 500;
    if (raw >= 500) return Math.round(raw / 50) * 50;
    return Math.max(50, Math.round(raw / 10) * 10);
  };

  const lowTarget = roundNice(300 * safePerUsd);
  const highTarget = roundNice(3500 * safePerUsd);
  const safeActive =
    Number.isFinite(activeTarget) && activeTarget > 0 ? activeTarget : highTarget;

  return { lowTarget, highTarget, activeTarget: safeActive };
}

export function decomposeWiseQuotes(params: {
  sourceCurrency: string;
  targetCurrency: string;
  payInGroup: WisePayInGroup;
  lowQuote: RawWiseApiQuote;
  highQuote: RawWiseApiQuote;
  activeQuote?: RawWiseApiQuote | null;
}): WiseMechanismResult {
  const {
    sourceCurrency,
    targetCurrency,
    payInGroup,
    lowQuote,
    highQuote,
    activeQuote,
  } = params;

  const rate =
    (activeQuote?.rate && activeQuote.rate > 0 ? activeQuote.rate : null) ??
    (highQuote.rate && highQuote.rate > 0 ? highQuote.rate : null) ??
    (lowQuote.rate && lowQuote.rate > 0 ? lowQuote.rate : 1);

  const lowOpt = pickWisePaymentOption(lowQuote, payInGroup);
  const highOpt = pickWisePaymentOption(highQuote, payInGroup);
  const activeOpt = activeQuote
    ? pickWisePaymentOption(activeQuote, payInGroup)
    : null;

  const activeUnavailable = Boolean(activeQuote && !activeOpt);

  // Determine two distinct points for linear decomposition (supports card when highAnchor exceeds card limit but activeTarget doesn't)
  let calPointA = lowOpt;
  let calPointB = highOpt;
  if (!calPointB && calPointA && activeOpt && Math.abs(activeOpt.targetAmount - calPointA.targetAmount) > 1) {
    calPointB = activeOpt;
  } else if (!calPointA && calPointB && activeOpt && Math.abs(activeOpt.targetAmount - calPointB.targetAmount) > 1) {
    calPointA = activeOpt;
  }

  const cardAtActive = activeQuote
    ? pickWisePaymentOption(activeQuote, 'card')
    : pickWisePaymentOption(highQuote, 'card');

  if (activeUnavailable || !calPointA || !calPointB) {
    return {
      supported: false,
      source: 'fallback_estimate',
      sourceCurrency,
      targetCurrency,
      payInGroup,
      payInCode: payInGroup === 'card' ? 'CARD' : 'BANK_TRANSFER',
      payInLabel: payInGroup === 'card' ? 'Kartu Debit' : 'Transfer Bank',
      wiseRate: rate,
      fixedFeeB: 0,
      convertSpreadPercent: 0.48,
      fixedPayInSource: 0,
      fixedWiseSource: 0,
      activeSpendTarget: activeQuote?.targetAmount ?? highQuote.targetAmount ?? 1000,
      activeQuoteTotalFeeSource: 0,
      activeQuoteEffectivePercent: 0.48,
      estimatedDelivery: '',
      hasCardAlternative: Boolean(cardAtActive),
      cardQuoteTotalFeeSource: cardAtActive?.totalFeeSource ?? null,
      lowAnchorTarget: lowQuote.targetAmount ?? 300,
      lowAnchorFeeSource: 0,
      highAnchorTarget: highQuote.targetAmount ?? 3500,
      highAnchorFeeSource: 0,
      volumeDiscountActive: false,
      errorMessage:
        payInGroup === 'card'
          ? 'Kartu tidak tersedia di nominal ini pada Wise (pakai Transfer Bank).'
          : 'Opsi pembayaran Wise tidak tersedia untuk pasangan ini.',
    };
  }

  const effectiveLow =
    calPointA.targetAmount <= calPointB.targetAmount ? calPointA : calPointB;
  const effectiveHigh =
    calPointA.targetAmount <= calPointB.targetAmount ? calPointB : calPointA;

  // Decompose Wise's standard linear schedule from low & high quotes
  const cal = calibrateLinearWiseSchedule(
    effectiveLow.targetAmount,
    effectiveLow.totalFeeSource,
    effectiveHigh.targetAmount,
    effectiveHigh.totalFeeSource,
    rate,
  );

  // If the user's active spend is in Wise's volume-discount tier (actual fee drops strictly BELOW
  // the low->high linear curve by > 0.025%), anchor locally to activeQuote so Option B at plannedSpendTarget is 100% exact!
  let finalFixedFeeB = cal.fixedFeeB;
  let finalSpreadPercent = cal.convertSpreadPercent;
  let volumeDiscountActive = false;

  if (activeOpt && activeOpt.targetAmount > effectiveHigh.targetAmount * 1.5) {
    const activePrincipal = activeOpt.targetAmount / rate;
    const expectedLinearFee =
      cal.fixedFeeB + (cal.convertSpreadPercent / 100) * activePrincipal;
    const expectedLinearPercent =
      activePrincipal > 0 ? (expectedLinearFee / activePrincipal) * 100 : 0;

    if (activeOpt.effectivePercent < expectedLinearPercent - 0.025) {
      volumeDiscountActive = true;
      const calHigh = calibrateLinearWiseSchedule(
        activeOpt.targetAmount,
        activeOpt.totalFeeSource,
        effectiveHigh.targetAmount,
        effectiveHigh.totalFeeSource,
        rate,
      );
      finalFixedFeeB = calHigh.fixedFeeB;
      finalSpreadPercent = calHigh.convertSpreadPercent;
    }
  }

  const refOpt = activeOpt ?? effectiveHigh;
  const fixedPayInSource = refOpt.payInFeeSource;
  const fixedWiseSource = Math.max(
    0,
    Number((finalFixedFeeB - fixedPayInSource).toFixed(2)),
  );

  return {
    supported: true,
    source: 'wise_live',
    sourceCurrency,
    targetCurrency,
    payInGroup,
    payInCode: refOpt.payIn,
    payInLabel: refOpt.payInLabel,
    wiseRate: rate,
    fixedFeeB: finalFixedFeeB,
    convertSpreadPercent: finalSpreadPercent,
    fixedPayInSource,
    fixedWiseSource,
    activeSpendTarget: refOpt.targetAmount,
    activeQuoteTotalFeeSource: refOpt.totalFeeSource,
    activeQuoteEffectivePercent: refOpt.effectivePercent,
    estimatedDelivery: refOpt.estimatedDelivery,
    hasCardAlternative: Boolean(cardAtActive),
    cardQuoteTotalFeeSource: cardAtActive?.totalFeeSource ?? null,
    lowAnchorTarget: effectiveLow.targetAmount,
    lowAnchorFeeSource: effectiveLow.totalFeeSource,
    highAnchorTarget: effectiveHigh.targetAmount,
    highAnchorFeeSource: effectiveHigh.totalFeeSource,
    volumeDiscountActive,
  };
}

interface LocalWiseCorridorProfile {
  payInCode: string;
  payInLabel: string;
  payInFixedUsd: number;
  wiseFixedUsd: number;
  variableSpreadPercent: number;
  cardVariablePercent: number;
  cardMaxUsd: number;
  delivery: string;
}

const LOCAL_WISE_SOURCE_PROFILES: Record<string, LocalWiseCorridorProfile> = {
  USD: {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'Transfer Bank',
    payInFixedUsd: 6.11,
    wiseFixedUsd: 1.79,
    variableSpreadPercent: 0.28,
    cardVariablePercent: 1.85,
    cardMaxUsd: 2000,
    delivery: '1-2 hari kerja',
  },
  HKD: {
    payInCode: 'HK_FPS_ID',
    payInLabel: 'FPS HK',
    payInFixedUsd: 0,
    wiseFixedUsd: 1.08,
    variableSpreadPercent: 0.39,
    cardVariablePercent: 4.12,
    cardMaxUsd: 5000,
    delivery: 'hitungan detik',
  },
  SGD: {
    payInCode: 'PAYNOW',
    payInLabel: 'PayNow SG',
    payInFixedUsd: 0,
    wiseFixedUsd: 0.95,
    variableSpreadPercent: 0.36,
    cardVariablePercent: 2.15,
    cardMaxUsd: 5000,
    delivery: 'hitungan detik',
  },
  EUR: {
    payInCode: 'PISP',
    payInLabel: 'Instant Bank',
    payInFixedUsd: 0,
    wiseFixedUsd: 0.92,
    variableSpreadPercent: 0.33,
    cardVariablePercent: 1.65,
    cardMaxUsd: 5000,
    delivery: 'hitungan detik',
  },
  GBP: {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'Transfer Bank',
    payInFixedUsd: 0,
    wiseFixedUsd: 0.85,
    variableSpreadPercent: 0.33,
    cardVariablePercent: 1.7,
    cardMaxUsd: 5000,
    delivery: 'hitungan detik',
  },
  AUD: {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'PayID / Bank',
    payInFixedUsd: 0,
    wiseFixedUsd: 1.05,
    variableSpreadPercent: 0.38,
    cardVariablePercent: 1.9,
    cardMaxUsd: 5000,
    delivery: 'hitungan menit',
  },
  IDR: {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'Transfer Bank',
    payInFixedUsd: 0,
    wiseFixedUsd: 1.95,
    variableSpreadPercent: 0.57,
    cardVariablePercent: 0,
    cardMaxUsd: 0,
    delivery: '1 hari kerja',
  },
  JPY: {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'Transfer Bank',
    payInFixedUsd: 0,
    wiseFixedUsd: 1.25,
    variableSpreadPercent: 0.44,
    cardVariablePercent: 3.1,
    cardMaxUsd: 3000,
    delivery: 'hitungan jam',
  },
  CHF: {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'Transfer Bank',
    payInFixedUsd: 0,
    wiseFixedUsd: 1.15,
    variableSpreadPercent: 0.34,
    cardVariablePercent: 2.0,
    cardMaxUsd: 4000,
    delivery: 'hitungan jam',
  },
};

export function buildLocalWiseScheduleFallback(params: {
  sourceCurrency: string;
  targetCurrency: string;
  targetAmount: number;
  sourcePerUsd: number;
  targetPerUsd: number;
  payInGroup: WisePayInGroup;
}): WiseMechanismResult {
  const src = params.sourceCurrency.trim().toUpperCase();
  const tgt = params.targetCurrency.trim().toUpperCase();
  const safeSrcPerUsd = params.sourcePerUsd > 0 ? params.sourcePerUsd : 1;
  const safeTgtPerUsd = params.targetPerUsd > 0 ? params.targetPerUsd : 1;
  const rate = safeTgtPerUsd / safeSrcPerUsd;
  const safeAmount = params.targetAmount > 0 ? params.targetAmount : 1000;
  const principalSource = safeAmount / rate;
  const principalUsd = principalSource / safeSrcPerUsd;

  const base = LOCAL_WISE_SOURCE_PROFILES[src] ?? {
    payInCode: 'BANK_TRANSFER',
    payInLabel: 'Transfer Bank',
    payInFixedUsd: 0.8,
    wiseFixedUsd: 1.45,
    variableSpreadPercent: 0.48,
    cardVariablePercent: 2.25,
    cardMaxUsd: 2500,
    delivery: '1 hari kerja',
  };

  const hasCardAlternative =
    base.cardMaxUsd > 0 && principalUsd <= base.cardMaxUsd && base.cardVariablePercent > 0;

  if (params.payInGroup === 'card' && !hasCardAlternative) {
    return {
      supported: false,
      source: 'fallback_estimate',
      sourceCurrency: src,
      targetCurrency: tgt,
      payInGroup: 'card',
      payInCode: 'CARD',
      payInLabel: 'Kartu Debit',
      wiseRate: rate,
      fixedFeeB: 0,
      convertSpreadPercent: base.variableSpreadPercent,
      fixedPayInSource: 0,
      fixedWiseSource: 0,
      activeSpendTarget: safeAmount,
      activeQuoteTotalFeeSource: 0,
      activeQuoteEffectivePercent: base.variableSpreadPercent,
      estimatedDelivery: '',
      hasCardAlternative: false,
      cardQuoteTotalFeeSource: null,
      lowAnchorTarget: 300 * safeTgtPerUsd,
      lowAnchorFeeSource: 0,
      highAnchorTarget: 3500 * safeTgtPerUsd,
      highAnchorFeeSource: 0,
      volumeDiscountActive: false,
      errorMessage: 'Kartu tidak tersedia di nominal ini pada Wise (pakai Transfer Bank).',
    };
  }

  const fixedWiseSource = Number((base.wiseFixedUsd * safeSrcPerUsd).toFixed(2));
  const fixedPayInSource =
    params.payInGroup === 'card'
      ? 0
      : Number((base.payInFixedUsd * safeSrcPerUsd).toFixed(2));
  const fixedFeeB = Number((fixedPayInSource + fixedWiseSource).toFixed(2));

  const rawSpread =
    params.payInGroup === 'card' ? base.cardVariablePercent : base.variableSpreadPercent;
  const volumeDiscountActive = params.payInGroup === 'bank' && principalUsd >= 25_000;
  const finalSpread = volumeDiscountActive
    ? Number(Math.max(0.18, rawSpread * 0.78).toFixed(4))
    : rawSpread;

  const activeTotalFee = Number(
    (fixedFeeB + (principalSource * finalSpread) / 100).toFixed(2),
  );
  const activeEffectivePct =
    principalSource > 0
      ? Number(((activeTotalFee / principalSource) * 100).toFixed(4))
      : finalSpread;

  return {
    supported: true,
    source: 'fallback_estimate',
    sourceCurrency: src,
    targetCurrency: tgt,
    payInGroup: params.payInGroup,
    payInCode: params.payInGroup === 'card' ? 'CARD' : base.payInCode,
    payInLabel:
      params.payInGroup === 'card'
        ? 'Kartu Debit (Est. Lokal)'
        : `${base.payInLabel} (Est. Lokal)`,
    wiseRate: rate,
    fixedFeeB,
    convertSpreadPercent: finalSpread,
    fixedPayInSource,
    fixedWiseSource,
    activeSpendTarget: safeAmount,
    activeQuoteTotalFeeSource: activeTotalFee,
    activeQuoteEffectivePercent: activeEffectivePct,
    estimatedDelivery: base.delivery,
    hasCardAlternative,
    cardQuoteTotalFeeSource: hasCardAlternative
      ? Number((fixedWiseSource + (principalSource * base.cardVariablePercent) / 100).toFixed(2))
      : null,
    lowAnchorTarget: Math.round(300 * safeTgtPerUsd),
    lowAnchorFeeSource: Number(
      (fixedFeeB + ((300 * safeSrcPerUsd * finalSpread) / 100)).toFixed(2),
    ),
    highAnchorTarget: Math.round(3500 * safeTgtPerUsd),
    highAnchorFeeSource: Number(
      (fixedFeeB + ((3500 * safeSrcPerUsd * finalSpread) / 100)).toFixed(2),
    ),
    volumeDiscountActive,
  };
}
