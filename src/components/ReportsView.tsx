import React, { useState } from 'react';
import { CalendarClock, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  COLOR_OPTIONS,
  EXPENSE_CATEGORIES,
  WALLET_TYPES,
  type ColorToken,
  type DashboardSummary,
  type WalletRecord,
  type WalletType,
} from '../shared/types';
import { formatDateID, formatRupiah, formatThousandInput, parseThousandInput } from '../utils/format';
import { WalletIcon, getTokenPalette } from './BrandMark';

interface ReportsViewProps {
  summary: DashboardSummary;
  hideBalances: boolean;
  onSaveWallet: (payload: {
    id?: number;
    name: string;
    type: WalletType;
    initialBalance: number;
    isLiability: boolean;
    colorToken: ColorToken;
  }) => Promise<void>;
  onDeleteWallet: (walletId: number) => Promise<void>;
  onCreateBill: (payload: {
    name: string;
    amount: number;
    dueDay: number;
    category: string;
    walletId: number | null;
  }) => Promise<void>;
  onDeleteBill: (billId: number) => Promise<void>;
}

export function ReportsView({
  summary,
  hideBalances,
  onSaveWallet,
  onDeleteWallet,
  onCreateBill,
  onDeleteBill,
}: ReportsViewProps) {
  const [showWalletForm, setShowWalletForm] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletRecord | null>(null);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('bank');
  const [wInitial, setWInitial] = useState('');
  const [wLiability, setWLiability] = useState(false);
  const [wColor, setWColor] = useState<ColorToken>('sky');
  const [savingWallet, setSavingWallet] = useState(false);
  const [confirmDeleteWalletId, setConfirmDeleteWalletId] = useState<number | null>(null);

  const [showBillForm, setShowBillForm] = useState(false);
  const [bName, setBName] = useState('');
  const [bAmount, setBAmount] = useState('');
  const [bDueDay, setBDueDay] = useState('15');
  const [bCategory, setBCategory] = useState<string>('Tagihan');
  const [bWalletId, setBWalletId] = useState<number>(summary.wallets[0]?.id ?? 0);
  const [savingBill, setSavingBill] = useState(false);

  function openNewWallet() {
    setEditingWallet(null);
    setWName('');
    setWType('bank');
    setWInitial('');
    setWLiability(false);
    setWColor('sky');
    setShowWalletForm(true);
  }

  function openEditWallet(w: WalletRecord) {
    setEditingWallet(w);
    setWName(w.name);
    setWType(w.type);
    setWInitial(formatThousandInput(String(Math.abs(w.initialBalance))));
    setWLiability(w.isLiability);
    setWColor(w.colorToken);
    setShowWalletForm(true);
  }

  async function handleWalletSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!wName.trim()) return;
    setSavingWallet(true);
    try {
      await onSaveWallet({
        id: editingWallet?.id,
        name: wName.trim(),
        type: wType,
        initialBalance: parseThousandInput(wInitial),
        isLiability: wLiability,
        colorToken: wColor,
      });
      setShowWalletForm(false);
      setEditingWallet(null);
    } finally {
      setSavingWallet(false);
    }
  }

  async function handleBillSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseThousandInput(bAmount);
    const day = Math.min(31, Math.max(1, Number(bDueDay) || 1));
    if (!bName.trim() || amt <= 0) return;
    setSavingBill(true);
    try {
      await onCreateBill({
        name: bName.trim(),
        amount: amt,
        dueDay: day,
        category: bCategory,
        walletId: bWalletId || null,
      });
      setBName('');
      setBAmount('');
      setShowBillForm(false);
    } finally {
      setSavingBill(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Dompet & Laporan</h1>
        <p className="text-sm text-[#64748B]">Kelola akun keuangan, jadwal tagihan rutin, dan ringkasan arus kas bersih.</p>
      </div>

      {/* Report Highlights */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bento-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Arus Kas Bersih Bulan Ini</p>
          <p
            className={`font-num mt-1.5 text-2xl font-bold ${
              summary.netCashflow >= 0 ? 'text-[#059669]' : 'text-[#E11D48]'
            }`}
          >
            {summary.netCashflow >= 0 ? '+' : ''}
            {formatRupiah(summary.netCashflow, hideBalances)}
          </p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Rasio Tabungan (Savings Rate)</p>
          <p className="font-num mt-1.5 text-2xl font-bold text-[#0284C7]">{summary.savingsRate}%</p>
          <p className="mt-1 text-xs text-[#64748B]">
            {summary.savingsRate >= 20 ? 'Sehat (di atas target 20%)' : 'Coba tingkatkan menuju ≥20%'}
          </p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Total Kekayaan Bersih</p>
          <p className="font-num mt-1.5 text-2xl font-bold text-[#0F172A]">
            {formatRupiah(summary.netWorth, hideBalances)}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Aset − Utang aktif</p>
        </div>
      </div>

      {/* Wallets Management */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">Daftar Dompet & Akun</h2>
          <button
            type="button"
            onClick={openNewWallet}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 text-xs font-semibold text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tambah Dompet
          </button>
        </div>

        {showWalletForm && (
          <form onSubmit={handleWalletSubmit} className="bento-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="w-name" className="block text-xs font-medium text-[#334155]">Nama Dompet</label>
              <input
                id="w-name"
                type="text"
                required
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Contoh: Bank Mandiri"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label htmlFor="w-type" className="block text-xs font-medium text-[#334155]">Jenis Akun</label>
              <select
                id="w-type"
                value={wType}
                onChange={(e) => setWType(e.target.value as WalletType)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm outline-none focus:border-[#0284C7]"
              >
                {WALLET_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="w-init" className="block text-xs font-medium text-[#334155]">Saldo Awal (Rp)</label>
              <input
                id="w-init"
                type="text"
                inputMode="numeric"
                value={wInitial}
                onChange={(e) => setWInitial(formatThousandInput(e.target.value))}
                placeholder="0"
                className="font-num mt-1.5 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] px-3 text-sm font-semibold outline-none focus:border-[#0284C7]"
              />
            </div>
            <div className="flex flex-col justify-end">
              <label className="flex min-h-[42px] cursor-pointer items-center gap-2 text-xs text-[#334155]">
                <input
                  type="checkbox"
                  checked={wLiability}
                  onChange={(e) => setWLiability(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1]"
                />
                <span>Tandai sebagai utang / kartu kredit</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#64748B]">Warna:</span>
                {COLOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={opt.label}
                    onClick={() => setWColor(opt.value)}
                    className={`h-6 w-6 rounded-full border-2 ${wColor === opt.value ? 'border-[#0F172A]' : 'border-transparent'}`}
                    style={{ backgroundColor: opt.swatch }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWalletForm(false)}
                  className="min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-medium text-[#334155]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWallet}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white hover:bg-[#047857]"
                >
                  {savingWallet && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingWallet ? 'Perbarui' : 'Simpan'}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summary.wallets.map((w) => {
            const palette = getTokenPalette(w.colorToken);
            const typeLabel = WALLET_TYPES.find((t) => t.value === w.type)?.label ?? w.type;
            return (
              <div key={w.id} className="bento-card flex flex-col justify-between p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${palette.bg} ${palette.text}`}>
                    <WalletIcon type={w.type} className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditWallet(w)}
                      aria-label="Edit dompet"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteWalletId === w.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteWallet(w.id);
                          setConfirmDeleteWalletId(null);
                        }}
                        className="rounded-lg bg-[#E11D48] px-2 py-1 text-[11px] font-semibold text-white"
                      >
                        Hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteWalletId(w.id)}
                        aria-label="Hapus dompet"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FFE4E6] hover:text-[#9F1239]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-sm font-semibold text-[#0F172A]">{w.name}</p>
                  <p className="text-xs text-[#64748B]">
                    {typeLabel}
                    {w.isLiability ? ' · Liabilitas' : ''}
                  </p>
                  <p className={`font-num mt-2 text-lg font-bold ${w.isLiability ? 'text-[#9F1239]' : 'text-[#0F172A]'}`}>
                    {formatRupiah(w.currentBalance, hideBalances)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recurring Bills & 6-Month Cashflow Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="bento-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">Pengingat Tagihan Rutin</h2>
              <p className="text-xs text-[#64748B]">Otomatis muncul di Dashboard 7 hari sebelumnya</p>
            </div>
            <button
              type="button"
              onClick={() => setShowBillForm((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#E0F2FE] px-3 text-xs font-semibold text-[#075985]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tagihan
            </button>
          </div>

          {showBillForm && (
            <form onSubmit={handleBillSubmit} className="mt-4 space-y-3 rounded-xl bg-[#F8FAFC] p-4">
              <input
                type="text"
                required
                value={bName}
                onChange={(e) => setBName(e.target.value)}
                placeholder="Nama tagihan (mis: WiFi)"
                className="min-h-[40px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={bAmount}
                  onChange={(e) => setBAmount(formatThousandInput(e.target.value))}
                  placeholder="Nominal Rp"
                  className="font-num min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={31}
                  required
                  value={bDueDay}
                  onChange={(e) => setBDueDay(e.target.value)}
                  placeholder="Tgl (1-31)"
                  className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={bCategory}
                  onChange={(e) => setBCategory(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select
                  value={bWalletId}
                  onChange={(e) => setBWalletId(Number(e.target.value))}
                  className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm"
                >
                  {summary.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <button
                type="submit"
                disabled={savingBill}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] text-xs font-semibold text-white"
              >
                {savingBill && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Simpan Pengingat
              </button>
            </form>
          )}

          <div className="mt-4 divide-y divide-[#F1F5F9]">
            {summary.bills.map((bill) => (
              <div key={bill.id} className="flex items-center justify-between gap-2 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CalendarClock className={`h-4 w-4 shrink-0 ${bill.daysUntilDue <= 7 ? 'text-[#D97706]' : 'text-[#64748B]'}`} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#0F172A]">{bill.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {formatDateID(bill.nextDueDate)} · {bill.daysUntilDue === 0 ? 'Hari ini' : `${bill.daysUntilDue} hari lagi`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-num text-xs font-semibold text-[#0F172A]">
                    {formatRupiah(bill.amount, hideBalances)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteBill(bill.id)}
                    aria-label="Hapus tagihan"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#FFE4E6] hover:text-[#9F1239]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bento-card overflow-hidden p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-[#0F172A]">Rekap Arus Kas 6 Bulan Terakhir</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-3">Bulan</th>
                  <th className="py-2.5 px-3 text-right">Pemasukan</th>
                  <th className="py-2.5 px-3 text-right">Pengeluaran</th>
                  <th className="py-2.5 pl-3 text-right">Selisih Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {summary.cashflow6Months.map((row) => {
                  const net = row.income - row.expense;
                  return (
                    <tr key={row.monthKey} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-3 font-medium text-[#334155] whitespace-nowrap">{row.label}</td>
                      <td className="font-num py-3 px-3 text-right text-[#059669] whitespace-nowrap">
                        {formatRupiah(row.income, hideBalances)}
                      </td>
                      <td className="font-num py-3 px-3 text-right text-[#E11D48] whitespace-nowrap">
                        {formatRupiah(row.expense, hideBalances)}
                      </td>
                      <td
                        className={`font-num py-3 pl-3 text-right font-semibold whitespace-nowrap ${
                          net >= 0 ? 'text-[#075985]' : 'text-[#9F1239]'
                        }`}
                      >
                        {net >= 0 ? '+' : ''}
                        {formatRupiah(net, hideBalances)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
