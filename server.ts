import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildWiseAnchors,
  decomposeWiseQuotes,
  type RawWiseApiQuote,
  type WiseMechanismResult,
  type WisePayInGroup,
} from './src/utils/wiseMechanism.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface CacheEntry {
  expiresAt: number;
  data: WiseMechanismResult;
}

const wiseCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60_000;

async function fetchWiseQuote(
  sourceCurrency: string,
  targetCurrency: string,
  targetAmount: number,
): Promise<{ ok: boolean; status: number; json: RawWiseApiQuote }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://api.wise.com/v3/quotes/', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'FX-Duel-Optimizer/1.0',
      },
      body: JSON.stringify({
        sourceCurrency,
        targetCurrency,
        targetAmount,
      }),
    });
    const json = (await res.json()) as RawWiseApiQuote;
    return { ok: res.ok, status: res.status, json };
  } finally {
    clearTimeout(timeout);
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/wise-mechanism', async (req, res) => {
    try {
      const rawSource = String(req.body?.sourceCurrency ?? '').trim().toUpperCase();
      const rawTarget = String(req.body?.targetCurrency ?? '').trim().toUpperCase();
      const rawAmount = Number(req.body?.targetAmount ?? 1000);
      const rawPerUsd = Number(req.body?.approxTargetPerUsd ?? 1);
      const payInGroup: WisePayInGroup =
        req.body?.payInGroup === 'card' ? 'card' : 'bank';

      if (
        !/^[A-Z]{3}$/.test(rawSource) ||
        !/^[A-Z]{3}$/.test(rawTarget) ||
        rawSource === rawTarget
      ) {
        res.status(400).json({
          supported: false,
          errorMessage: 'Kode mata uang sumber/tujuan tidak valid.',
        });
        return;
      }

      const anchors = buildWiseAnchors(rawPerUsd, rawAmount);
      const cacheKey = `${rawSource}:${rawTarget}:${payInGroup}:${anchors.lowTarget}:${anchors.highTarget}:${Math.round(anchors.activeTarget)}`;
      const cached = wiseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.data);
        return;
      }

      const shouldFetchActive =
        Math.abs(anchors.activeTarget - anchors.lowTarget) > 1 &&
        Math.abs(anchors.activeTarget - anchors.highTarget) > 1;

      const requests: Promise<{ ok: boolean; status: number; json: RawWiseApiQuote }>[] = [
        fetchWiseQuote(rawSource, rawTarget, anchors.lowTarget),
        fetchWiseQuote(rawSource, rawTarget, anchors.highTarget),
      ];
      if (shouldFetchActive) {
        requests.push(fetchWiseQuote(rawSource, rawTarget, anchors.activeTarget));
      }

      const [lowRes, highRes, activeRes] = await Promise.all(requests);

      if (!lowRes.ok || !highRes.ok) {
        const apiMsg =
          lowRes.json?.errors?.[0]?.message ??
          highRes.json?.errors?.[0]?.message ??
          `Koridor ${rawSource} → ${rawTarget} belum didukung Wise.`;
        res.json({
          supported: false,
          source: 'fallback_estimate',
          sourceCurrency: rawSource,
          targetCurrency: rawTarget,
          payInGroup,
          errorMessage: apiMsg,
        });
        return;
      }

      const resolvedActive =
        activeRes?.ok
          ? activeRes.json
          : Math.abs(anchors.activeTarget - anchors.lowTarget) <= 1
            ? lowRes.json
            : highRes.json;

      const decomposed = decomposeWiseQuotes({
        sourceCurrency: rawSource,
        targetCurrency: rawTarget,
        payInGroup,
        lowQuote: lowRes.json,
        highQuote: highRes.json,
        activeQuote: resolvedActive,
      });

      wiseCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        data: decomposed,
      });

      res.json(decomposed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi Wise.';
      res.status(502).json({
        supported: false,
        source: 'fallback_estimate',
        errorMessage: msg,
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FX Duel server listening on http://localhost:${PORT}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
