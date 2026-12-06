import {
  buildLocalWiseScheduleFallback,
  type WiseMechanismResult,
  type WisePayInGroup,
} from '../utils/wiseMechanism';

const clientWiseCache = new Map<
  string,
  { expiresAt: number; data: WiseMechanismResult }
>();
const CLIENT_TTL_MS = 45_000;

export async function fetchWiseMechanism(params: {
  sourceCurrency: string;
  targetCurrency: string;
  targetAmount: number;
  approxSourcePerUsd: number;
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

  try {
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

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const trimmed = rawText.trimStart();

    // Prevent SyntaxError: Unexpected token '<', "<!doctype "... when running static/preview Vite locally without Express proxy
    if (
      res.ok &&
      !trimmed.startsWith('<') &&
      trimmed.length > 0 &&
      (contentType.includes('application/json') || trimmed.startsWith('{'))
    ) {
      const data = JSON.parse(rawText) as WiseMechanismResult;
      if (data && typeof data === 'object' && 'supported' in data) {
        if (data.supported) {
          clientWiseCache.set(key, {
            expiresAt: Date.now() + CLIENT_TTL_MS,
            data,
          });
        }
        return data;
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (params.signal?.aborted) {
      throw err;
    }
    // Fall through cleanly to local Wise schedule engine
  }

  const fallback = buildLocalWiseScheduleFallback({
    sourceCurrency: src,
    targetCurrency: tgt,
    targetAmount: safeAmt,
    sourcePerUsd: params.approxSourcePerUsd,
    targetPerUsd: params.approxTargetPerUsd,
    payInGroup: params.payInGroup,
  });

  if (fallback.supported) {
    clientWiseCache.set(key, {
      expiresAt: Date.now() + 15_000,
      data: fallback,
    });
  }
  return fallback;
}
