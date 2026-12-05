import type { WiseMechanismResult, WisePayInGroup } from '../utils/wiseMechanism';

const clientWiseCache = new Map<
  string,
  { expiresAt: number; data: WiseMechanismResult }
>();
const CLIENT_TTL_MS = 45_000;

export async function fetchWiseMechanism(params: {
  sourceCurrency: string;
  targetCurrency: string;
  targetAmount: number;
  approxTargetPerUsd: number;
  payInGroup: WisePayInGroup;
  signal?: AbortSignal;
}): Promise<WiseMechanismResult> {
  const src = params.sourceCurrency.trim().toUpperCase();
  const tgt = params.targetCurrency.trim().toUpperCase();
  const safeAmt =
    Number.isFinite(params.targetAmount) && params.targetAmount > 0
      ? params.targetAmount
      : 1000;
  const key = `${src}:${tgt}:${params.payInGroup}:${Math.round(safeAmt)}`;

  const cached = clientWiseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const res = await fetch('/api/wise-mechanism', {
    method: 'POST',
    signal: params.signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceCurrency: src,
      targetCurrency: tgt,
      targetAmount: safeAmt,
      approxTargetPerUsd: params.approxTargetPerUsd,
      payInGroup: params.payInGroup,
    }),
  });

  if (!res.ok && res.status >= 500) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = (await res.json()) as WiseMechanismResult;
  if (data.supported) {
    clientWiseCache.set(key, {
      expiresAt: Date.now() + CLIENT_TTL_MS,
      data,
    });
  }
  return data;
}
