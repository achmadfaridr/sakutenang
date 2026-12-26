import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Pencil, ShieldAlert } from 'lucide-react';
import { BUDGET_CATEGORIES, type BudgetRecord } from '../shared/types';
import {
  formatMonthLabelID,
  formatRupiah,
  formatThousandInput,
  parseThousandInput,
} from '../utils/format';
import { CategoryIcon } from './BrandMark';

interface BudgetsViewProps {
  monthKey: string;
  budgets: BudgetRecord[];
  hideBalances: boolean;
  onSaveBudget: (payload: { category: string; monthlyLimit: number; monthKey: string }) => Promise<void>;
}

export function BudgetsView({ monthKey, budgets, hideBalances, onSaveBudget }: BudgetsViewProps) {
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [savingCategory, setSavingCategory] = useState<string | null>(null);

  const budgetMap = new Map(budgets.map((b) => [b.category, b]));
  const rows = BUDGET_CATEGORIES.map((category) => {
    const existing = budgetMap.get(category);
    return {
      category,
      monthlyLimit: existing?.monthlyLimit ?? 0,
      spent: existing?.spent ?? 0,
    };
  });

  const totalLimit = rows.reduce((a, b) => a + b.monthlyLimit, 0);
  const totalSpent = rows.reduce((a, b) => a + b.spent, 0);
  const overallPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

  async function handleSave(category: string) {
    const amount = parseThousandInput(limitInput);
    setSavingCategory(category);
    try {
      await onSaveBudget({ category, monthlyLimit: amount, monthKey });
      setEditingCategory(null);
    } finally {
      setSavingCategory(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Anggaran Bulanan</h1>
        <p className="text-sm text-[#64748B]">
          Batas pengeluaran periode {formatMonthLabelID(monthKey)}
        </p>
      </div>

      {/* Summary Card */}
      <section className="bento-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Total Terpakai dari Seluruh Pos Anggaran</p>
            <p className="font-num mt-1 text-2xl font-bold text-[#0F172A] sm:text-3xl">
              {formatRupiah(totalSpent, hideBalances)}
              <span className="ml-2 text-base font-medium text-[#64748B]">
                / {formatRupiah(totalLimit, hideBalances)}
              </span>
            </p>
          </div>
          <p className="font-num text-sm font-semibold text-[#075985]">{overallPct}% terpakai</p>
        </div>
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
          <div
            className={`h-full rounded-full ${
              overallPct >= 100
                ? 'bg-[#E11D48]'
                : overallPct >= 75
                  ? 'bg-[#D97706]'
                  : 'bg-[#059669]'
            }`}
            style={{ width: `${Math.min(100, overallPct)}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#059669]" />
            Aman (&lt;75%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#D97706]" />
            Mendekati Limit (75%–99%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#E11D48]" />
            Melebihi Anggaran (≥100%)
          </span>
        </div>
      </section>

      {/* Category Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map((row) => {
          const pct = row.monthlyLimit > 0 ? Math.round((row.spent / row.monthlyLimit) * 100) : 0;
          const isOver = row.monthlyLimit > 0 && pct >= 100;
          const isWarning = row.monthlyLimit > 0 && pct >= 75 && pct < 100;
          const remaining = row.monthlyLimit - row.spent;
          const isEditing = editingCategory === row.category;

          const barColor = isOver ? 'bg-[#E11D48]' : isWarning ? 'bg-[#D97706]' : 'bg-[#059669]';
          const statusColor = isOver
            ? 'text-[#9F1239]'
            : isWarning
              ? 'text-[#92400E]'
              : 'text-[#065F46]';
          const statusLabel = isOver
            ? 'Melebihi Anggaran'
            : isWarning
              ? 'Mendekati Limit'
              : 'Aman';
          const StatusIcon = isOver ? ShieldAlert : isWarning ? AlertTriangle : CheckCircle2;

          return (
            <article key={row.category} className="bento-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#075985]">
                    <CategoryIcon category={row.category} className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">{row.category}</h3>
                    <div className={`mt-0.5 flex items-center gap-1 text-xs font-medium ${statusColor}`}>
                      <StatusIcon className="h-3.5 w-3.5" />
                      <span>
                        {statusLabel} ({pct}%)
                      </span>
                    </div>
                  </div>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(row.category);
                      setLimitInput(formatThousandInput(String(row.monthlyLimit)));
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Atur
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="mt-4 flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={limitInput}
                      onChange={(e) => setLimitInput(formatThousandInput(e.target.value))}
                      className="font-num min-h-[40px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-sm font-semibold outline-none focus:border-[#0284C7]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSave(row.category)}
                    disabled={savingCategory === row.category}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#0284C7] px-3.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
                  >
                    {savingCategory === row.category && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    className="min-h-[40px] rounded-xl bg-[#F1F5F9] px-3 text-xs font-medium text-[#475569]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-num">
                      Terpakai <strong className="text-[#0F172A]">{formatRupiah(row.spent, hideBalances)}</strong>
                    </span>
                    <span className={`font-num font-medium ${remaining < 0 ? 'text-[#9F1239]' : 'text-[#475569]'}`}>
                      {remaining < 0
                        ? `Lewat ${formatRupiah(Math.abs(remaining), hideBalances)}`
                        : `Sisa ${formatRupiah(remaining, hideBalances)}`}
                    </span>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
