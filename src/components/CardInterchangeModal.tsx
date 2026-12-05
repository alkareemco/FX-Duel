import { ExternalLink, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  KC_FED_2026_COUNTRIES,
  KC_FED_2026_EXCEL_URL,
  KC_FED_2026_REPORT_URL,
  KC_FED_CRAWLED_SOURCES,
} from '../data/cardInterchangeData';
import type {
  CardTierType,
  CurrencyCode,
  MerchantSectorType,
  ResolvedCardBenchmark,
} from '../types/fx';
import { formatPercent } from '../utils/currencies';
import {
  computeCreditPercent,
  computeDebitPercent,
  getSectorLabel,
} from '../utils/cardInterchange';
import { CurrencyFlag } from './CurrencyFlag';

interface CardInterchangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceCurrency: CurrencyCode;
  targetCurrency: CurrencyCode;
  benchmark: ResolvedCardBenchmark;
  activeTier: CardTierType;
  activeSector: MerchantSectorType;
  onApplyBenchmark: (patch: {
    cardTier?: CardTierType;
    sector?: MerchantSectorType;
    overrideSpreadPercent?: number;
    targetCurrency?: CurrencyCode;
  }) => void;
}

type ModalTabId = 'active' | 'countries' | 'sources';

export function CardInterchangeModal({
  isOpen,
  onClose,
  sourceCurrency,
  targetCurrency,
  benchmark,
  activeTier,
  activeSector,
  onApplyBenchmark,
}: CardInterchangeModalProps) {
  const [modalTab, setModalTab] = useState<ModalTabId>('active');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return KC_FED_2026_COUNTRIES;
    return KC_FED_2026_COUNTRIES.filter(
      (c) =>
        c.countryName.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.mappedCurrencies.some((m) => m.toLowerCase().includes(q)),
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  const sectors: MerchantSectorType[] = ['retail', 'ecomm', 'grocery', 'gas'];
  const tiers: { id: CardTierType; label: string }[] = [
    { id: 'debit', label: 'Debit' },
    { id: 'credit', label: 'Kredit' },
    { id: 'premium', label: 'Premium' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="interchange-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 px-3 pt-3 pb-24 backdrop-blur-xs sm:px-5 sm:pt-5 sm:pb-24"
      onClick={onClose}
    >
      <div
        data-testid="card-interchange-modal"
        className="platinum-card flex max-h-[calc(100vh-120px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-900/12 px-5 py-3.5 dark:border-white/10">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#007FA3] dark:text-[#22C3E6]">
              <span>Kansas City Fed · Agustus 2026</span>
              <span className="text-slate-400 dark:text-zinc-600">—</span>
              <span>35 Yurisdiksi & Sumber Resmi</span>
            </div>
            <h2
              id="interchange-modal-title"
              className="mt-0.5 text-base font-bold text-slate-900 dark:text-zinc-100 sm:text-lg"
            >
              Referensi Interchange & Spread Kartu ({sourceCurrency} → {targetCurrency})
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="platinum-inset flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 px-5 py-2 dark:border-white/10">
          <div className="platinum-inset inline-flex rounded-lg p-0.5 text-xs">
            {(
              [
                { id: 'active', label: `Pair ${targetCurrency}` },
                { id: 'countries', label: '35 Negara KC Fed' },
                { id: 'sources', label: `Sumber Crawl (${KC_FED_CRAWLED_SOURCES.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setModalTab(t.id)}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  modalTab === t.id
                    ? 'bg-[#008DB8] text-white dark:bg-[#22C3E6]/20 dark:text-[#5CE1FF]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <a
              href={KC_FED_2026_REPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#007FA3] hover:underline dark:text-[#22C3E6]"
            >
              PDF 2026 <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={KC_FED_2026_EXCEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Excel 2026 <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {modalTab === 'active' && (
            <div className="space-y-4">
              <div className="platinum-inset rounded-xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CurrencyFlag code={targetCurrency} size="lg" />
                    <div>
                      <div className="text-xs text-slate-600 dark:text-zinc-400">
                        {benchmark.isDirectCountryMatch
                          ? benchmark.record?.region
                          : 'Jadwal Lintas Negara'}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
                        {benchmark.countryName} ({targetCurrency})
                      </h3>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      Spread Terpilih ({getSectorLabel(activeSector)})
                    </div>
                    <div className="font-mono-tabular text-xl font-extrabold text-[#007FA3] dark:text-[#22C3E6]">
                      {formatPercent(benchmark.spreadPercent)}
                    </div>
                  </div>
                </div>

                {/* Tier & Sector Quick Controls */}
                <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-slate-900/10 pt-3 dark:border-white/10 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                      Tipe Kartu
                    </div>
                    <div className="platinum-field inline-flex rounded-lg p-0.5 text-xs">
                      {tiers.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onApplyBenchmark({ cardTier: t.id })}
                          className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                            activeTier === t.id
                              ? 'bg-[#008DB8] text-white dark:bg-[#22C3E6]/25 dark:text-[#5CE1FF]'
                              : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                      Sektor Merchant
                    </div>
                    <div className="platinum-field inline-flex flex-wrap rounded-lg p-0.5 text-xs">
                      {sectors.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => onApplyBenchmark({ sector: s })}
                          className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                            activeSector === s
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-300'
                              : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                          }`}
                        >
                          {getSectorLabel(s)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Key Rate Tiles */}
                <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="platinum-field rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      Debit ($40 eq)
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {benchmark.domesticDebitPercent !== null
                        ? formatPercent(benchmark.domesticDebitPercent)
                        : '—'}
                    </div>
                  </div>
                  <div className="platinum-field rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      Kredit Standar
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {benchmark.domesticCreditPercent !== null
                        ? formatPercent(benchmark.domesticCreditPercent)
                        : '—'}
                    </div>
                  </div>
                  <div className="platinum-field rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      Kredit Premium
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {benchmark.domesticPremiumPercent !== null
                        ? formatPercent(benchmark.domesticPremiumPercent)
                        : '—'}
                    </div>
                  </div>
                  <div className="platinum-field rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400">
                      Lintas Negara
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#007FA3] dark:text-[#22C3E6]">
                      {benchmark.crossBorderCreditPercent !== null
                        ? formatPercent(benchmark.crossBorderCreditPercent)
                        : 'Sama'}
                    </div>
                  </div>
                </div>

                {/* Crawled Insight & 1-click Apply Cross-Border */}
                <div className="mt-3.5 rounded-lg border border-slate-900/10 bg-slate-900/5 p-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300">
                  <p>{benchmark.crawledNote}</p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={benchmark.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#007FA3] hover:underline dark:text-[#22C3E6]"
                    >
                      Sumber: {benchmark.sourceLabel}{' '}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>

                    {benchmark.isCrossBorder &&
                      benchmark.crossBorderCreditPercent !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyBenchmark({
                              overrideSpreadPercent:
                                benchmark.crossBorderCreditPercent ?? undefined,
                            });
                            onClose();
                          }}
                          className="rounded-lg border border-[#007FA3]/60 bg-[#00ADD8]/15 px-3 py-1 font-semibold text-[#006988] transition-colors hover:bg-[#00ADD8]/25 dark:border-[#22C3E6]/60 dark:text-[#5CE1FF]"
                        >
                          Pakai Tarif Lintas Negara (
                          {formatPercent(benchmark.crossBorderCreditPercent)})
                        </button>
                      )}
                  </div>
                </div>
              </div>

              {benchmark.record && (
                <div className="platinum-inset overflow-x-auto rounded-xl">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-900/10 text-[11px] text-slate-600 dark:border-white/10 dark:text-zinc-400">
                        <th className="px-3.5 py-2 font-medium">Sektor Kredit</th>
                        <th className="px-3.5 py-2 text-right font-medium">Regulasi</th>
                        <th className="px-3.5 py-2 text-right font-medium">MC Standar</th>
                        <th className="px-3.5 py-2 text-right font-medium">MC Premium</th>
                        <th className="px-3.5 py-2 text-right font-medium">Visa Standar</th>
                        <th className="px-3.5 py-2 text-right font-medium">Visa Premium</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/10 dark:divide-white/5 font-mono-tabular">
                      {sectors.map((sec) => {
                        const row = benchmark.record!.credit[sec];
                        return (
                          <tr
                            key={sec}
                            onClick={() => onApplyBenchmark({ sector: sec })}
                            className={`cursor-pointer transition-colors ${
                              activeSector === sec
                                ? 'bg-[#00ADD8]/15'
                                : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
                            }`}
                          >
                            <td className="px-3.5 py-2 font-sans font-semibold text-slate-900 dark:text-zinc-100">
                              {getSectorLabel(sec)}
                            </td>
                            <td className="px-3.5 py-2 text-right text-slate-700 dark:text-zinc-300">
                              {row.regulated !== undefined ? formatPercent(row.regulated) : '—'}
                            </td>
                            <td className="px-3.5 py-2 text-right text-slate-700 dark:text-zinc-300">
                              {row.mcNoPremium !== undefined ? formatPercent(row.mcNoPremium) : '—'}
                            </td>
                            <td className="px-3.5 py-2 text-right text-slate-700 dark:text-zinc-300">
                              {row.mcPremium !== undefined ? formatPercent(row.mcPremium) : '—'}
                            </td>
                            <td className="px-3.5 py-2 text-right text-slate-700 dark:text-zinc-300">
                              {row.visaNoPremium !== undefined
                                ? formatPercent(row.visaNoPremium)
                                : '—'}
                            </td>
                            <td className="px-3.5 py-2 text-right text-slate-700 dark:text-zinc-300">
                              {row.visaPremium !== undefined ? formatPercent(row.visaPremium) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {modalTab === 'countries' && (
            <div className="space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari negara atau kode mata uang (EUR, CHF, AUD, JPY, TRY, USD)..."
                  className="platinum-inset w-full rounded-lg py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-500 focus:border-[#007FA3] focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#22C3E6]"
                />
              </div>

              <div className="platinum-inset overflow-x-auto rounded-xl">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-900/12 text-[11px] text-slate-600 dark:border-white/10 dark:text-zinc-400">
                      <th className="px-3 py-2 font-medium">Negara</th>
                      <th className="px-3 py-2 font-medium">Kurs</th>
                      <th className="px-3 py-2 text-right font-medium">Debit ($40)</th>
                      <th className="px-3 py-2 text-right font-medium">Kredit</th>
                      <th className="px-3 py-2 text-right font-medium">Premium</th>
                      <th className="px-3 py-2 text-right font-medium">E-Comm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/10 dark:divide-white/5">
                    {filteredCountries.map((c) => {
                      const deb = computeDebitPercent(c);
                      const cred = computeCreditPercent(c, 'retail', false);
                      const prem = computeCreditPercent(c, 'retail', true);
                      const ecom = computeCreditPercent(c, 'ecomm', false);
                      const isActive =
                        c.currencyCode === targetCurrency.toUpperCase() ||
                        c.mappedCurrencies.includes(targetCurrency.toUpperCase());

                      return (
                        <tr
                          key={c.id}
                          onClick={() => {
                            onApplyBenchmark({ targetCurrency: c.currencyCode });
                            onClose();
                          }}
                          className={`cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#00ADD8]/15'
                              : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <td className="px-3 py-2 font-semibold text-slate-900 dark:text-zinc-100">
                            <div className="flex items-center gap-2">
                              <CurrencyFlag code={c.currencyCode} size="sm" />
                              <span>{c.countryName}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono-tabular font-bold text-slate-700 dark:text-zinc-300">
                            {c.currencyCode}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular text-[#007FA3] dark:text-[#22C3E6]">
                            {deb !== null ? formatPercent(deb) : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular text-slate-800 dark:text-zinc-200">
                            {cred !== null ? formatPercent(cred) : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular text-slate-700 dark:text-zinc-300">
                            {prem !== null ? formatPercent(prem) : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular text-slate-700 dark:text-zinc-300">
                            {ecom !== null ? formatPercent(ecom) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {modalTab === 'sources' && (
            <div className="space-y-2.5">
              {KC_FED_CRAWLED_SOURCES.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="platinum-inset block rounded-xl p-3 transition-colors hover:border-[#007FA3]/60 dark:hover:border-[#22C3E6]/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                      {src.title}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        src.status === 'verified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {src.region}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
                    {src.extractedHighlight}
                  </p>
                  <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#007FA3] dark:text-[#22C3E6]">
                    <span className="truncate max-w-md sm:max-w-lg">{src.url}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
