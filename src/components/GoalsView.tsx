import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Plus, Target, Trash2 } from 'lucide-react';
import { COLOR_OPTIONS, type ColorToken, type SavingsGoalRecord, type WalletRecord } from '../shared/types';
import {
  formatDateID,
  formatRupiah,
  formatThousandInput,
  monthsBetweenNow,
  parseThousandInput,
} from '../utils/format';
import { getTokenPalette } from './BrandMark';

interface GoalsViewProps {
  goals: SavingsGoalRecord[];
  wallets: WalletRecord[];
  hideBalances: boolean;
  onCreateGoal: (payload: {
    name: string;
    targetAmount: number;
    deadline: string;
    walletId: number | null;
    colorToken: ColorToken;
  }) => Promise<void>;
  onDeleteGoal: (goalId: number) => Promise<void>;
  onOpenDeposit: (goal: SavingsGoalRecord) => void;
}

export function GoalsView({
  goals,
  wallets,
  hideBalances,
  onCreateGoal,
  onDeleteGoal,
  onOpenDeposit,
}: GoalsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [walletId, setWalletId] = useState<number>(wallets[0]?.id ?? 0);
  const [colorToken, setColorToken] = useState<ColorToken>('mint');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [expandedGoalId, setExpandedGoalId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const targetAmount = parseThousandInput(targetInput);
    if (!name.trim()) {
      setError('Nama target wajib diisi.');
      return;
    }
    if (targetAmount <= 0) {
      setError('Target nominal harus lebih dari Rp 0.');
      return;
    }
    setSaving(true);
    try {
      await onCreateGoal({
        name: name.trim(),
        targetAmount,
        deadline,
        walletId: walletId || null,
        colorToken,
      });
      setName('');
      setTargetInput('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat target tabungan.');
    } finally {
      setSaving(false);
    }
  }

  const totalSaved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
  const totalTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Tabungan & Goals</h1>
          <p className="font-num text-sm text-[#64748B]">
            Total terkumpul {formatRupiah(totalSaved, hideBalances)} dari {formatRupiah(totalTarget, hideBalances)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0369A1] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Target Baru
        </button>
      </div>

      {showForm && (
        <section className="bento-card p-6">
          <h2 className="font-display text-base font-bold text-[#0F172A]">Buat Target Tabungan Baru</h2>
          <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="goal-name" className="block text-xs font-medium text-[#334155]">
                Nama Goal
              </label>
              <input
                id="goal-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Dana Umrah"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label htmlFor="goal-target" className="block text-xs font-medium text-[#334155]">
                Target Nominal (Rp)
              </label>
              <input
                id="goal-target"
                type="text"
                inputMode="numeric"
                required
                value={targetInput}
                onChange={(e) => setTargetInput(formatThousandInput(e.target.value))}
                placeholder="25.000.000"
                className="font-num mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label htmlFor="goal-deadline" className="block text-xs font-medium text-[#334155]">
                Tenggat Waktu
              </label>
              <input
                id="goal-deadline"
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label htmlFor="goal-wallet" className="block text-xs font-medium text-[#334155]">
                Dompet Penyimpanan
              </label>
              <select
                id="goal-wallet"
                value={walletId}
                onChange={(e) => setWalletId(Number(e.target.value))}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
              >
                <option value={0}>Tidak ditentukan</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#475569]">Warna:</span>
                {COLOR_OPTIONS.slice(0, 4).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={opt.label}
                    onClick={() => setColorToken(opt.value)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      colorToken === opt.value ? 'scale-110 border-[#0F172A]' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: opt.swatch }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#334155]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Target
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-[#9F1239] sm:col-span-2 lg:col-span-4">{error}</p>}
          </form>
        </section>
      )}

      {/* Goals Bento Grid */}
      {goals.length === 0 ? (
        <section className="bento-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <Target className="h-8 w-8 text-[#94A3B8]" />
          <p className="mt-3 text-sm font-medium text-[#334155]">Belum ada target tabungan.</p>
          <p className="mt-1 text-xs text-[#64748B]">Buat target pertama Anda untuk melihat kalkulator setoran bulanan otomatis.</p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const pct = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const monthsLeft = monthsBetweenNow(goal.deadline);
            const monthlyNeeded = remaining === 0 ? 0 : Math.ceil(remaining / Math.max(1, monthsLeft));
            const palette = getTokenPalette(goal.colorToken);
            const isExpanded = expandedGoalId === goal.id;

            return (
              <article key={goal.id} className="bento-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-lg font-bold text-[#0F172A]">{goal.name}</h3>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {goal.walletName ?? 'Tanpa dompet khusus'} · Tenggat {formatDateID(goal.deadline)}
                      </p>
                    </div>
                    <span className={`font-num shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${palette.bg} ${palette.text}`}>
                      {pct}%
                    </span>
                  </div>

                  <div className="mt-5">
                    <p className="font-num text-2xl font-bold text-[#0F172A]">
                      {formatRupiah(goal.currentAmount, hideBalances)}
                    </p>
                    <p className="font-num mt-0.5 text-xs text-[#64748B]">
                      dari target {formatRupiah(goal.targetAmount, hideBalances)}
                    </p>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div className={`h-full rounded-full ${palette.bar}`} style={{ width: `${pct}%` }} />
                  </div>

                  {/* Auto Monthly Calculator */}
                  <div className="mt-4 rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155]">
                    {remaining === 0 ? (
                      <span className="font-semibold text-[#065F46]">Selamat, target tabungan sudah tercapai!</span>
                    ) : monthsLeft === 0 ? (
                      <span>
                        Tenggat telah lewat · kurang{' '}
                        <strong className="font-num font-semibold text-[#9F1239]">
                          {formatRupiah(remaining, hideBalances)}
                        </strong>
                      </span>
                    ) : (
                      <span>
                        Butuh menabung{' '}
                        <strong className="font-num font-semibold text-[#075985]">
                          {formatRupiah(monthlyNeeded, hideBalances)} / bulan
                        </strong>{' '}
                        selama {monthsLeft} bulan untuk mencapai target tepat waktu.
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 space-y-3 border-t border-[#F1F5F9] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDeposit(goal)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 text-xs font-semibold text-[#065F46] transition-colors hover:bg-[#BBF7D0]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Setor
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9]"
                    >
                      Riwayat ({goal.deposits.length})
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    {confirmDeleteId === goal.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteGoal(goal.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[38px] rounded-xl bg-[#E11D48] px-3 text-xs font-semibold text-white"
                      >
                        Yakin
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(goal.id)}
                        aria-label="Hapus target"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#FFE4E6] hover:text-[#9F1239]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="max-h-44 space-y-2 overflow-y-auto pt-1">
                      {goal.deposits.length === 0 ? (
                        <p className="text-xs text-[#64748B]">Belum ada riwayat setoran.</p>
                      ) : (
                        goal.deposits.map((dep) => (
                          <div key={dep.id} className="flex items-center justify-between text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#334155]">{dep.note}</p>
                              <p className="text-[11px] text-[#64748B]">{formatDateID(dep.date)}</p>
                            </div>
                            <span className="font-num ml-2 shrink-0 font-semibold text-[#059669]">
                              +{formatRupiah(dep.amount, hideBalances)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
