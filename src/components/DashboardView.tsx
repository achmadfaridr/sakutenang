import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import type {
  DashboardSummary,
  NavTab,
  SavingsGoalRecord,
  TransactionType,
} from '../shared/types';
import { formatDateID, formatMonthLabelID, formatRupiah } from '../utils/format';
import { CategoryIcon, WalletIcon, getTokenPalette } from './BrandMark';
import { CashflowChart, DONUT_COLORS, ExpenseDonutChart } from './Charts';

interface DashboardViewProps {
  summary: DashboardSummary;
  hideBalances: boolean;
  onTogglePrivacy: () => void;
  onQuickAdd: (type: TransactionType) => void;
  onOpenDeposit: (goal: SavingsGoalRecord) => void;
  onNavigate: (tab: NavTab) => void;
}

export function DashboardView({
  summary,
  hideBalances,
  onTogglePrivacy,
  onQuickAdd,
  onOpenDeposit,
  onNavigate,
}: DashboardViewProps) {
  const [chartRange, setChartRange] = useState<'6m' | '30d'>('6m');

  const recentTx = summary.transactions.slice(0, 5);
  const dueSoonBills = summary.bills.filter((b) => b.daysUntilDue <= 7);
  const priorityGoals = summary.goals.slice(0, 3);
  const overBudgetCount = summary.budgets.filter((b) => b.monthlyLimit > 0 && b.spent >= b.monthlyLimit).length;
  const warningBudgetCount = summary.budgets.filter((b) => {
    if (b.monthlyLimit <= 0) return false;
    const pct = (b.spent / b.monthlyLimit) * 100;
    return pct >= 75 && pct < 100;
  }).length;

  return (
    <div className="space-y-5">
      {/* Gentle AI Pulse Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#DCE8F0] bg-gradient-to-r from-[#E0F2FE]/80 via-white to-[#DCFCE7]/75 px-5 py-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#075985]">
            <Sparkles className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>Ringkasan Bulan {formatMonthLabelID(summary.monthKey)}</span>
          </div>
          <p className="mt-1 text-sm text-[#334155]">
            Rasio tabungan Anda saat ini{' '}
            <strong className="font-num font-semibold text-[#065F46]">{summary.savingsRate}%</strong>
            {overBudgetCount > 0 && ` · ${overBudgetCount} kategori melewati batas anggaran`}
            {warningBudgetCount > 0 && ` · ${warningBudgetCount} kategori mendekati limit`}
            {overBudgetCount === 0 && warningBudgetCount === 0 && ' · Semua anggaran masih terkendali'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('insights')}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] whitespace-nowrap sm:self-center"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Tanya Saran AI
        </button>
      </div>

      {/* 12-Column Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Bento Card 1 (Hero, 6 cols): Kekayaan Bersih & Saldo Utama */}
        <section className="bento-card flex flex-col justify-between p-6 lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#475569]">Kekayaan Bersih</span>
              <button
                type="button"
                onClick={onTogglePrivacy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              >
                {hideBalances ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                <span>{hideBalances ? 'Tampilkan' : 'Sembunyikan'}</span>
              </button>
            </div>

            <p className="font-num mt-2 text-3xl font-bold tracking-tight text-[#0F172A] sm:text-[34px]">
              {formatRupiah(summary.netWorth, hideBalances)}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
              <span>Aset {formatRupiah(summary.totalAssets, hideBalances)}</span>
              <span aria-hidden="true">·</span>
              <span>Utang {formatRupiah(summary.totalLiabilities, hideBalances)}</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#E2E8F0] pt-5">
            <div className="rounded-xl bg-[#DCFCE7]/55 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#065F46]">
                <ArrowDownLeft className="h-3.5 w-3.5" />
                <span>Pemasukan Bulan Ini</span>
              </div>
              <p className="font-num mt-1.5 text-base font-semibold text-[#065F46] sm:text-lg">
                {formatRupiah(summary.monthlyIncome, hideBalances)}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFE4E6]/55 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9F1239]">
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span>Pengeluaran Bulan Ini</span>
              </div>
              <p className="font-num mt-1.5 text-base font-semibold text-[#9F1239] sm:text-lg">
                {formatRupiah(summary.monthlyExpense, hideBalances)}
              </p>
            </div>
          </div>
        </section>

        {/* Bento Card 2 (6 cols): Rincian Multi-Dompet */}
        <section className="bento-card flex flex-col justify-between p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">Rincian Multi-Dompet</h2>
              <p className="text-xs text-[#64748B]">{summary.wallets.length} akun keuangan aktif</p>
            </div>
            <button
              type="button"
              onClick={() => onQuickAdd('transfer')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E0F2FE] px-3.5 text-xs font-semibold text-[#075985] transition-colors hover:bg-[#BAE6FD] whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Transfer
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {summary.wallets.slice(0, 4).map((w) => {
              const palette = getTokenPalette(w.colorToken);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="flex flex-col justify-between rounded-xl bg-[#F8FAFC] p-3.5 text-left transition-colors hover:bg-[#F0F9FF]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-[#475569]">{w.name}</span>
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${palette.bg} ${palette.text}`}>
                      <WalletIcon type={w.type} className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className={`font-num mt-2 text-base font-semibold ${w.isLiability ? 'text-[#9F1239]' : 'text-[#0F172A]'}`}>
                    {formatRupiah(w.currentBalance, hideBalances)}
                  </p>
                </button>
              );
            })}
            {summary.wallets.length === 0 && (
              <div className="col-span-full flex flex-col items-center justify-center rounded-xl bg-[#F8FAFC] py-8 text-center">
                <Wallet className="h-6 w-6 text-[#94A3B8]" />
                <p className="mt-2 text-sm text-[#64748B]">Belum ada dompet tercatat</p>
              </div>
            )}
          </div>
        </section>

        {/* Bento Card 3 (8 cols): Grafik Arus Kas */}
        <section className="bento-card p-6 lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">Grafik Arus Kas</h2>
              <div className="mt-1 flex items-center gap-4 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
                  Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#F43F5E]" />
                  Pengeluaran
                </span>
              </div>
            </div>

            <div className="inline-flex self-start rounded-xl bg-[#F1F5F9] p-1 sm:self-center">
              <button
                type="button"
                onClick={() => setChartRange('6m')}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  chartRange === '6m' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                6 Bulan
              </button>
              <button
                type="button"
                onClick={() => setChartRange('30d')}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  chartRange === '30d' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                30 Hari
              </button>
            </div>
          </div>

          <div className="mt-5">
            <CashflowChart
              data={chartRange === '6m' ? summary.cashflow6Months : summary.cashflow30Days}
              mode={chartRange}
              hidden={hideBalances}
            />
          </div>
        </section>

        {/* Bento Card 4 (4 cols): Porsi Pengeluaran Terbesar */}
        <section className="bento-card flex flex-col justify-between p-6 lg:col-span-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">Pengeluaran Terbesar</h2>
            <p className="text-xs text-[#64748B]">4 kategori belanja teratas bulan ini</p>
          </div>

          <div className="my-4">
            <ExpenseDonutChart categories={summary.topExpenseCategories} hidden={hideBalances} />
          </div>

          <div className="space-y-2.5">
            {summary.topExpenseCategories.map((cat, idx) => (
              <div key={cat.category} className="flex items-center justify-between text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: DONUT_COLORS[idx] ?? '#64748B' }}
                  />
                  <span className="truncate font-medium text-[#334155]">{cat.category}</span>
                </div>
                <div className="font-num ml-2 shrink-0 text-[#475569]">
                  {cat.percentage}% · {formatRupiah(cat.amount, hideBalances)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bento Card 5 (5 cols): Progress Target Tabungan */}
        <section className="bento-card flex flex-col p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">Target Tabungan</h2>
              <p className="text-xs text-[#64748B]">Progres prioritas Anda</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] whitespace-nowrap shrink-0"
            >
              Kelola Goals
            </button>
          </div>

          <div className="mt-5 flex-1 space-y-5">
            {priorityGoals.map((goal) => {
              const pct = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
              const palette = getTokenPalette(goal.colorToken);
              return (
                <div key={goal.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">{goal.name}</p>
                      <p className="font-num text-xs text-[#64748B]">
                        {formatRupiah(goal.currentAmount, hideBalances)} / {formatRupiah(goal.targetAmount, hideBalances)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDeposit(goal)}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 text-xs font-semibold text-[#065F46] transition-colors hover:bg-[#BBF7D0] whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Setor
                    </button>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className={`h-full rounded-full ${palette.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span>{pct}% terkumpul</span>
                    <span>Tenggat {formatDateID(goal.deadline)}</span>
                  </div>
                </div>
              );
            })}
            {priorityGoals.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-xl bg-[#F8FAFC] py-8 text-center">
                <Target className="h-6 w-6 text-[#94A3B8]" />
                <p className="mt-2 text-sm text-[#64748B]">Belum ada target tabungan</p>
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="mt-3 text-xs font-semibold text-[#0284C7] hover:underline"
                >
                  Buat Target Pertama
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Bento Card 6 (7 cols): Transaksi Terakhir & Pengingat Tagihan */}
        <section className="bento-card flex flex-col p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">Transaksi Terakhir & Tagihan</h2>
              <p className="text-xs text-[#64748B]">5 mutasi terbaru Anda</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] whitespace-nowrap shrink-0"
            >
              Lihat Semua
            </button>
          </div>

          {dueSoonBills.length > 0 && (
            <div className="mt-4 rounded-xl bg-[#FEF3C7]/75 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                <CalendarClock className="h-4 w-4 shrink-0" />
                <span>Pengingat tagihan jatuh tempo dalam 7 hari ke depan</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {dueSoonBills.map((bill) => (
                  <div key={bill.id} className="flex items-center justify-between text-xs text-[#78350F]">
                    <span className="truncate font-medium">
                      {bill.name} ·{' '}
                      {bill.daysUntilDue === 0
                        ? 'Hari ini'
                        : `${bill.daysUntilDue} hari lagi`}
                    </span>
                    <span className="font-num ml-2 shrink-0 font-semibold">
                      {formatRupiah(bill.amount, hideBalances)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 divide-y divide-[#F1F5F9]">
            {recentTx.map((tx) => {
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const iconBg = isIncome
                ? 'bg-[#DCFCE7] text-[#065F46]'
                : isTransfer
                  ? 'bg-[#E0F2FE] text-[#075985]'
                  : 'bg-[#FFE4E6] text-[#9F1239]';
              const amtClass = isIncome
                ? 'text-[#059669]'
                : isTransfer
                  ? 'text-[#0284C7]'
                  : 'text-[#0F172A]';
              const sign = isIncome ? '+' : isTransfer ? '' : '-';

              return (
                <div key={tx.id} className="flex min-h-[56px] items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                      <CategoryIcon category={tx.category} type={tx.type} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0F172A]">
                        {tx.note || tx.category}
                      </p>
                      <p className="truncate text-xs text-[#64748B]">
                        {isTransfer
                          ? `${tx.walletName ?? 'Dompet'} → ${tx.toWalletName ?? 'Dompet'}`
                          : `${tx.category} · ${tx.walletName ?? 'Dompet'}`}{' '}
                        · {formatDateID(tx.date)}
                      </p>
                    </div>
                  </div>
                  <p className={`font-num shrink-0 text-sm font-semibold ${amtClass}`}>
                    {sign}
                    {formatRupiah(tx.amount, hideBalances)}
                  </p>
                </div>
              );
            })}
            {recentTx.length === 0 && (
              <div className="py-8 text-center text-sm text-[#64748B]">
                Belum ada transaksi tercatat. Tekan tombol + untuk mulai mencatat.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
