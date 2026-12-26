import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { SavingsGoalRecord, WalletRecord } from '../shared/types';
import { formatRupiah, formatThousandInput, parseThousandInput, todayISO } from '../utils/format';

interface GoalDepositModalProps {
  open: boolean;
  goal: SavingsGoalRecord | null;
  wallets: WalletRecord[];
  onClose: () => void;
  onDeposit: (
    goalId: number,
    payload: {
      amount: number;
      date: string;
      sourceWalletId: number | null;
      recordTransfer: boolean;
      note: string;
    },
  ) => Promise<void>;
}

export function GoalDepositModal({ open, goal, wallets, onClose, onDeposit }: GoalDepositModalProps) {
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(todayISO());
  const [sourceWalletId, setSourceWalletId] = useState<number>(0);
  const [recordTransfer, setRecordTransfer] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !goal) return;
    setError('');
    setAmountInput('');
    setDate(todayISO());
    const candidateSource = wallets.find((w) => w.id !== goal.walletId) ?? wallets[0];
    setSourceWalletId(candidateSource?.id ?? 0);
    setRecordTransfer(Boolean(goal.walletId && candidateSource && candidateSource.id !== goal.walletId));
    setNote(`Setoran ${goal.name}`);
  }, [open, goal, wallets]);

  if (!open || !goal) return null;

  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!goal) return;
    setError('');
    const amount = parseThousandInput(amountInput);
    if (amount <= 0) {
      setError('Masukkan nominal setoran lebih dari Rp 0.');
      return;
    }

    setSaving(true);
    try {
      await onDeposit(goal.id, {
        amount,
        date,
        sourceWalletId: sourceWalletId || null,
        recordTransfer,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat setoran.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-[#DCE8F0] bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-[#CBD5E1] sm:hidden" />

        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Setor ke Target</h2>
            <p className="text-xs text-[#64748B]">
              {goal.name} · Kurang {formatRupiah(remaining)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <label htmlFor="dep-amount" className="block text-sm font-medium text-[#334155]">
              Nominal Setoran (Rp)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#64748B]">
                Rp
              </span>
              <input
                id="dep-amount"
                type="text"
                inputMode="numeric"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(formatThousandInput(e.target.value))}
                placeholder="500.000"
                className="font-num min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-11 pr-4 text-lg font-semibold text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#BBF7D0]"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {[250000, 500000, 1000000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountInput(formatThousandInput(String(preset)))}
                  className="rounded-lg bg-[#DCFCE7]/70 px-2.5 py-1 text-xs font-medium text-[#065F46] hover:bg-[#DCFCE7]"
                >
                  +{formatRupiah(preset)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="dep-source" className="block text-sm font-medium text-[#334155]">
                Dompet Asal
              </label>
              <select
                id="dep-source"
                value={sourceWalletId}
                onChange={(e) => setSourceWalletId(Number(e.target.value))}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dep-date" className="block text-sm font-medium text-[#334155]">
                Tanggal
              </label>
              <input
                id="dep-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>

          {goal.walletId && sourceWalletId !== goal.walletId && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#F0F9FF] p-3 text-xs text-[#075985]">
              <input
                type="checkbox"
                checked={recordTransfer}
                onChange={(e) => setRecordTransfer(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#93C5FD] text-[#0284C7]"
              />
              <span>
                Catat juga sebagai transfer otomatis ke <strong>{goal.walletName ?? 'dompet target'}</strong> agar saldo dompet tetap akurat.
              </span>
            </label>
          )}

          <div>
            <label htmlFor="dep-note" className="block text-sm font-medium text-[#334155]">
              Catatan
            </label>
            <input
              id="dep-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-sm text-[#9F1239]">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Setor Sekarang
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
