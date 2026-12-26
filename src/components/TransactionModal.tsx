import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type TransactionRecord,
  type TransactionType,
  type WalletRecord,
} from '../shared/types';
import { formatThousandInput, parseThousandInput, todayISO } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  wallets: WalletRecord[];
  initialType?: TransactionType;
  editingTx?: TransactionRecord | null;
  onSave: (payload: {
    id?: number;
    type: TransactionType;
    amount: number;
    category: string;
    walletId: number;
    toWalletId: number | null;
    date: string;
    note: string;
  }) => Promise<void>;
}

export function TransactionModal({
  open,
  onClose,
  wallets,
  initialType = 'expense',
  editingTx = null,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amountInput, setAmountInput] = useState('');
  const [walletId, setWalletId] = useState<number>(0);
  const [toWalletId, setToWalletId] = useState<number>(0);
  const [category, setCategory] = useState<string>('Makan & Minum');
  const [date, setDate] = useState<string>(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setAmountInput(formatThousandInput(String(editingTx.amount)));
      setWalletId(editingTx.walletId);
      setToWalletId(editingTx.toWalletId ?? 0);
      setCategory(editingTx.category);
      setDate(editingTx.date);
      setNote(editingTx.note);
    } else {
      setType(initialType);
      setAmountInput('');
      setWalletId(wallets[0]?.id ?? 0);
      setToWalletId(wallets[1]?.id ?? 0);
      setCategory(
        initialType === 'income'
          ? INCOME_CATEGORIES[0]
          : initialType === 'transfer'
            ? 'Transfer'
            : EXPENSE_CATEGORIES[0],
      );
      setDate(todayISO());
      setNote('');
    }
  }, [open, editingTx, initialType, wallets]);

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    if (nextType === 'income') setCategory(INCOME_CATEGORIES[0]);
    else if (nextType === 'expense') setCategory(EXPENSE_CATEGORIES[0]);
    else setCategory('Transfer');
    if (nextType === 'transfer' && toWalletId === walletId) {
      const other = wallets.find((w) => w.id !== walletId);
      if (other) setToWalletId(other.id);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const amount = parseThousandInput(amountInput);
    if (amount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih dompet terlebih dahulu.');
      return;
    }
    if (type === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setError('Pilih dompet tujuan yang berbeda dari dompet asal.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSave({
        id: editingTx?.id,
        type,
        amount,
        category: type === 'transfer' ? 'Transfer' : category,
        walletId,
        toWalletId: type === 'transfer' ? toWalletId : null,
        date,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const categoryList = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-[#DCE8F0] bg-white shadow-xl sm:rounded-2xl"
      >
        {/* Mobile grab bar */}
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-[#CBD5E1] sm:hidden" />

        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <h2 id="tx-modal-title" className="font-display text-lg font-bold text-[#0F172A]">
            {editingTx ? 'Edit Transaksi' : 'Catat Transaksi Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {/* Segmented Transaction Type */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F1F5F9] p-1">
            {(
              [
                { value: 'expense', label: 'Keluar', active: 'bg-[#FFE4E6] text-[#9F1239]' },
                { value: 'income', label: 'Masuk', active: 'bg-[#DCFCE7] text-[#065F46]' },
                { value: 'transfer', label: 'Transfer', active: 'bg-[#E0F2FE] text-[#075985]' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleTypeSwitch(opt.value)}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                  type === opt.value ? `${opt.active} shadow-sm` : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Nominal Input */}
          <div>
            <label htmlFor="tx-amount" className="block text-sm font-medium text-[#334155]">
              Nominal (Rp)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#64748B]">
                Rp
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(formatThousandInput(e.target.value))}
                placeholder="0"
                className="font-num min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-11 pr-4 text-lg font-semibold text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>
          </div>

          {/* Wallet Selection */}
          <div className={`grid gap-3 ${type === 'transfer' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <label htmlFor="tx-wallet" className="block text-sm font-medium text-[#334155]">
                {type === 'income' ? 'Masuk ke Dompet' : 'Dompet Asal'}
              </label>
              <select
                id="tx-wallet"
                value={walletId}
                onChange={(e) => setWalletId(Number(e.target.value))}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' && (
              <div>
                <label htmlFor="tx-to-wallet" className="block text-sm font-medium text-[#334155]">
                  Dompet Tujuan
                </label>
                <select
                  id="tx-to-wallet"
                  value={toWalletId}
                  onChange={(e) => setToWalletId(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
                >
                  {wallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* Category & Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {type !== 'transfer' ? (
              <div>
                <label htmlFor="tx-category" className="block text-sm font-medium text-[#334155]">
                  Kategori
                </label>
                <select
                  id="tx-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
                >
                  {categoryList.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-end">
                <p className="w-full rounded-xl bg-[#E0F2FE]/60 px-3 py-2.5 text-xs text-[#075985]">
                  Transfer antar-dompet tidak dihitung sebagai pemasukan atau pengeluaran baru.
                </p>
              </div>
            )}

            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-[#334155]">
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
              />
            </div>
          </div>

          {/* Note */}
          <div>
            <label htmlFor="tx-note" className="block text-sm font-medium text-[#334155]">
              Catatan (Opsional)
            </label>
            <input
              id="tx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Makan siang bersama tim"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-sm text-[#9F1239]">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2 pb-safe">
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
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingTx ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
