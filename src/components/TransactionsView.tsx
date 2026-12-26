import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type TransactionRecord,
  type TransactionType,
  type WalletRecord,
} from '../shared/types';
import { formatDateID, formatRupiah } from '../utils/format';
import { CategoryIcon } from './BrandMark';

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  hideBalances: boolean;
  onAdd: (type?: TransactionType) => void;
  onEdit: (tx: TransactionRecord) => void;
  onDelete: (txId: number) => Promise<void>;
}

export function TransactionsView({
  transactions,
  wallets,
  hideBalances,
  onAdd,
  onEdit,
  onDelete,
}: TransactionsViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [search, setSearch] = useState('');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const allCategories = useMemo(() => {
    const set = new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Transfer', 'Tabungan']);
    for (const tx of transactions) set.add(tx.category);
    return Array.from(set);
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (walletFilter !== 'all') {
        const wId = Number(walletFilter);
        if (tx.walletId !== wId && tx.toWalletId !== wId) return false;
      }
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (q) {
        const hay = `${tx.note} ${tx.category} ${tx.walletName ?? ''} ${tx.toWalletName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, walletFilter, categoryFilter, search]);

  function handleExportCSV() {
    const headers = ['Tanggal', 'Tipe', 'Kategori', 'Dompet Asal', 'Dompet Tujuan', 'Nominal (Rp)', 'Catatan'];
    const rows = filtered.map((tx) => [
      tx.date,
      tx.type === 'income' ? 'Pemasukan' : tx.type === 'expense' ? 'Pengeluaran' : 'Transfer',
      tx.category,
      tx.walletName ?? '',
      tx.toWalletName ?? '',
      String(tx.amount),
      `"${(tx.note || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sakutenang-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmDelete(id: number) {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Transaksi & Alur Kas</h1>
          <p className="text-sm text-[#64748B]">
            Menampilkan {filtered.length} dari {transactions.length} catatan transaksi
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => onAdd('expense')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0284C7] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0369A1] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <section className="bento-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented Type Filter */}
          <div className="inline-flex w-full rounded-xl bg-[#F1F5F9] p-1 sm:w-auto">
            {(
              [
                { value: 'all', label: 'Semua' },
                { value: 'income', label: 'Masuk' },
                { value: 'expense', label: 'Keluar' },
                { value: 'transfer', label: 'Transfer' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                className={`min-h-[38px] flex-1 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:flex-initial ${
                  typeFilter === opt.value
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search & Dropdowns */}
          <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3 lg:max-w-2xl">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari catatan / kategori..."
                className="min-h-[40px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
              />
            </div>
            <select
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              aria-label="Filter dompet"
              className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
            >
              <option value="all">Semua Dompet</option>
              {wallets.map((w) => (
                <option key={w.id} value={String(w.id)}>
                  {w.name}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori"
              className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0284C7]"
            >
              <option value="all">Semua Kategori</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Transaction List */}
      <section className="bento-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#334155]">Tidak ada transaksi yang cocok dengan filter.</p>
            <p className="mt-1 text-xs text-[#64748B]">Ubah kata kunci pencarian atau catat transaksi baru.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {filtered.map((tx) => {
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const iconBg = isIncome
                ? 'bg-[#DCFCE7] text-[#065F46]'
                : isTransfer
                  ? 'bg-[#E0F2FE] text-[#075985]'
                  : 'bg-[#FFE4E6] text-[#9F1239]';
              const amountColor = isIncome
                ? 'text-[#059669]'
                : isTransfer
                  ? 'text-[#0284C7]'
                  : 'text-[#0F172A]';
              const sign = isIncome ? '+' : isTransfer ? '' : '-';
              const isConfirming = confirmDeleteId === tx.id;

              return (
                <div
                  key={tx.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                      <CategoryIcon category={tx.category} type={tx.type} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {tx.note || tx.category}
                      </p>
                      <p className="truncate text-xs text-[#64748B]">
                        {isTransfer
                          ? `Transfer · ${tx.walletName ?? 'Dompet'} → ${tx.toWalletName ?? 'Dompet'}`
                          : `${tx.category} · ${tx.walletName ?? 'Dompet'}`}{' '}
                        · {formatDateID(tx.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <p className={`font-num text-sm font-semibold ${amountColor}`}>
                      {sign}
                      {formatRupiah(tx.amount, hideBalances)}
                    </p>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(tx.id)}
                          disabled={deletingId === tx.id}
                          className="min-h-[34px] rounded-lg bg-[#E11D48] px-2.5 text-xs font-semibold text-white hover:bg-[#BE123C] disabled:opacity-60"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] rounded-lg bg-[#E2E8F0] px-2.5 text-xs font-medium text-[#334155]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label="Edit transaksi"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0F2FE] hover:text-[#075985]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          aria-label="Hapus transaksi"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FFE4E6] hover:text-[#9F1239]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
