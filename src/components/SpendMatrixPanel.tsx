import { BANK_TEMPLATES } from '../data/bankTemplates';
import type { FxCalculationResult, FxCalculatorInput } from '../types/fx';
import { formatCurrencyAmount, formatPercent } from '../utils/currencies';
import { CurrencyFlag } from './CurrencyFlag';

interface SpendMatrixPanelProps {
  input: FxCalculatorInput;
  result: FxCalculationResult;
  activeTemplateId: string | null;
  onSelectTemplateAndDuel: (templateId: string) => void;
  onSetSpendTarget: (spendTarget: number) => void;
}

export function SpendMatrixPanel({
  input,
  result,
  activeTemplateId,
  onSelectTemplateAndDuel,
  onSetSpendTarget,
}: SpendMatrixPanelProps) {
  return (
    <section
      aria-labelledby="spend-matrix-heading"
      className="platinum-card space-y-5 rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-slate-900/12 dark:border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
            <span>Skala</span>
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-slate-800 dark:text-zinc-200">
              <CurrencyFlag code={input.sourceCurrency} size="sm" />
              {input.sourceCurrency}
              <span className="text-slate-500 dark:text-zinc-500">→</span>
              <CurrencyFlag code={input.targetCurrency} size="sm" />
              {input.targetCurrency}
            </span>
          </div>
          <h2
            id="spend-matrix-heading"
            className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100 sm:text-xl"
          >
            Matriks Skala Belanja
          </h2>
        </div>

        <span className="font-mono-tabular text-xs text-slate-700 dark:text-zinc-300">
          Belanja aktif{' '}
          <strong className="text-[#007FA3] dark:text-[#22C3E6]">
            {formatCurrencyAmount(input.plannedSpendTarget, input.targetCurrency)}
          </strong>
        </span>
      </div>

      {/* 5-Tier Spend Scale Table */}
      <div className="platinum-inset overflow-x-auto rounded-lg">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-900/12 dark:border-white/10 text-[11px] text-slate-600 dark:text-zinc-400">
              <th className="px-3.5 py-2.5 font-medium">Skala</th>
              <th className="px-3.5 py-2.5 text-right font-medium">
                Nominal ({input.targetCurrency})
              </th>
              <th className="px-3.5 py-2.5 text-right font-medium">
                Direct Card ({input.sourceCurrency})
              </th>
              <th className="px-3.5 py-2.5 text-right font-medium">
                Pre-Convert ({input.sourceCurrency})
              </th>
              <th className="px-3.5 py-2.5 text-right font-medium">Selisih</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/10 dark:divide-white/5">
            {result.tiers.map((row) => (
              <tr
                key={row.multiplierLabel}
                onClick={() => onSetSpendTarget(Math.round(row.spendTarget))}
                className={`cursor-pointer transition-colors ${
                  row.isBreakevenTier
                    ? 'bg-[#00ADD8]/15 hover:bg-[#00ADD8]/20'
                    : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
                }`}
              >
                <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-zinc-200">
                  {row.label}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono-tabular text-slate-900 dark:text-zinc-200">
                  {formatCurrencyAmount(row.spendTarget, input.targetCurrency)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono-tabular text-[#007FA3] dark:text-[#22C3E6]">
                  {formatCurrencyAmount(row.feeASource, input.sourceCurrency)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyAmount(row.feeBSource, input.sourceCurrency)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold">
                  {row.winner === 'TIE' ? (
                    <span className="text-slate-600 dark:text-zinc-300">Impas</span>
                  ) : row.winner === 'B' ? (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Pre-Convert (+
                      {formatCurrencyAmount(row.savingsSource, input.sourceCurrency)})
                    </span>
                  ) : (
                    <span className="text-[#007FA3] dark:text-[#22C3E6]">
                      Direct Card (+
                      {formatCurrencyAmount(row.savingsSource, input.sourceCurrency)})
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bank Templates Grid */}
      <div>
        <h3 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-zinc-200">
          Preset Bank
        </h3>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
          {BANK_TEMPLATES.map((tpl) => {
            const isActive = activeTemplateId === tpl.id;
            const totalPctA =
              tpl.optionA.cardFxFeePercent +
              tpl.optionA.networkSpreadPercent +
              (tpl.optionA.weekendMarkupEnabled ? 0.5 : 0);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplateAndDuel(tpl.id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  isActive
                    ? 'border-[#007FA3]/70 bg-[#00ADD8]/15 dark:border-[#22C3E6]/70 dark:bg-[#00ADD8]/12'
                    : 'platinum-inset hover:border-slate-900/30 dark:hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                    {tpl.title}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-slate-800 dark:text-zinc-200">
                    <CurrencyFlag code={tpl.sourceCurrency} size="sm" />
                    {tpl.sourceCurrency}
                    <span className="text-slate-500 dark:text-zinc-500">→</span>
                    <CurrencyFlag code={tpl.targetCurrency} size="sm" />
                    {tpl.targetCurrency}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                  {tpl.description}
                </p>
                <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/10 dark:border-white/10 pt-2 font-mono-tabular text-[11px]">
                  <span className="text-[#007FA3] dark:text-[#22C3E6]">
                    Card {formatPercent(totalPctA)}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Fixed {formatCurrencyAmount(tpl.optionB.fixedFeeB, tpl.sourceCurrency)} +{' '}
                    {formatPercent(tpl.optionB.convertSpreadPercent)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
