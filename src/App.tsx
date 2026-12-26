import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ArrowLeftRight,
  CloudUpload,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PieChart,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { AuthView } from './components/AuthView';
import { BrandMark } from './components/BrandMark';
import { BudgetsView } from './components/BudgetsView';
import { DashboardView } from './components/DashboardView';
import { DeployGuideView } from './components/DeployGuideView';
import { GoalDepositModal } from './components/GoalDepositModal';
import { GoalsView } from './components/GoalsView';
import { InsightsView } from './components/InsightsView';
import { ReportsView } from './components/ReportsView';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { apiFetch, getMemorySessionToken, setMemorySessionToken } from './lib/api';
import { auth, logOutFirebase } from './lib/firebase';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  supabaseCreateBill,
  supabaseCreateGoal,
  supabaseDeleteBill,
  supabaseDeleteGoal,
  supabaseDeleteTransaction,
  supabaseDeleteWallet,
  supabaseDepositGoal,
  supabaseGetCurrentUser,
  supabaseGetDashboardSummary,
  supabaseLogout,
  supabaseResetDemo,
  supabaseSaveBudget,
  supabaseSaveTransaction,
  supabaseSaveWallet,
} from './lib/supabaseService';
import type {
  ColorToken,
  DashboardSummary,
  NavTab,
  SavingsGoalRecord,
  TransactionRecord,
  TransactionType,
  UserProfile,
  WalletType,
} from './shared/types';

const PRIMARY_NAV: Array<{ id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Ringkas', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transaksi', shortLabel: 'Kas', icon: ArrowLeftRight },
  { id: 'goals', label: 'Tabungan & Goals', shortLabel: 'Goals', icon: Target },
  { id: 'budgets', label: 'Anggaran', shortLabel: 'Budget', icon: PieChart },
  { id: 'reports', label: 'Dompet & Laporan', shortLabel: 'Dompet', icon: Wallet },
];

const SECONDARY_NAV: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'insights', label: 'Saran AI', icon: Sparkles },
  { id: 'deploy', label: 'Panduan Deploy', icon: CloudUpload },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [hideBalances, setHideBalances] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalInitialType, setTxModalInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [depositGoal, setDepositGoal] = useState<SavingsGoalRecord | null>(null);

  // Reset confirmation
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'error' } | null>(null);

  const showToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3000);
  }, []);

  const refreshDashboard = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = isSupabaseConfigured
        ? await supabaseGetDashboardSummary()
        : await apiFetch<DashboardSummary>('/api/dashboard');
      setSummary(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  // Listen to existing session (Supabase when configured, otherwise Firebase Google Sign-In)
  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      let active = true;
      supabaseGetCurrentUser()
        .then((u) => {
          if (active && u) setUser(u);
        })
        .catch(() => {
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setAuthReady(true);
        });

      const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!session) {
          setUser(null);
          return;
        }
        if (event === 'SIGNED_IN') {
          try {
            const u = await supabaseGetCurrentUser();
            if (active && u) setUser(u);
          } catch {
            // Keep existing state if profile/seed check fails transiently
          }
        }
      });

      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !getMemorySessionToken()) {
        try {
          const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
          if (!getMemorySessionToken()) {
            setUser(res.user);
          }
        } catch {
          if (!getMemorySessionToken()) {
            setUser(null);
          }
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Load dashboard whenever user signs in
  useEffect(() => {
    if (user) {
      refreshDashboard();
    } else {
      setSummary(null);
    }
  }, [user, refreshDashboard]);

  async function handleLogout() {
    try {
      if (isSupabaseConfigured) {
        await supabaseLogout();
      } else if (user?.authProvider === 'password') {
        await apiFetch('/api/auth/logout', { method: 'POST' });
        setMemorySessionToken(null);
      } else {
        await logOutFirebase();
      }
    } catch {
      setMemorySessionToken(null);
    }
    setUser(null);
    setSummary(null);
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      const data = isSupabaseConfigured
        ? await supabaseResetDemo()
        : await apiFetch<DashboardSummary>('/api/seed/reset', { method: 'POST' });
      setSummary(data);
      setConfirmReset(false);
      setMobileMenuOpen(false);
      showToast('Data contoh berhasil diatur ulang.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengatur ulang data.', 'error');
    } finally {
      setResetting(false);
    }
  }

  async function handleSaveTransaction(payload: {
    id?: number;
    type: TransactionType;
    amount: number;
    category: string;
    walletId: number;
    toWalletId: number | null;
    date: string;
    note: string;
  }) {
    if (isSupabaseConfigured) {
      await supabaseSaveTransaction(payload);
      showToast(payload.id ? 'Transaksi berhasil diperbarui.' : 'Transaksi baru tercatat.');
    } else if (payload.id) {
      await apiFetch(`/api/transactions/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Transaksi berhasil diperbarui.');
    } else {
      await apiFetch('/api/transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Transaksi baru tercatat.');
    }
    await refreshDashboard();
  }

  async function handleDeleteTransaction(txId: number) {
    if (isSupabaseConfigured) {
      await supabaseDeleteTransaction(txId);
    } else {
      await apiFetch(`/api/transactions/${txId}`, { method: 'DELETE' });
    }
    showToast('Transaksi dihapus dan saldo telah dihitung ulang.');
    await refreshDashboard();
  }

  async function handleCreateGoal(payload: {
    name: string;
    targetAmount: number;
    deadline: string;
    walletId: number | null;
    colorToken: ColorToken;
  }) {
    if (isSupabaseConfigured) {
      await supabaseCreateGoal(payload);
    } else {
      await apiFetch('/api/goals', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    showToast('Target tabungan baru dibuat.');
    await refreshDashboard();
  }

  async function handleDeleteGoal(goalId: number) {
    if (isSupabaseConfigured) {
      await supabaseDeleteGoal(goalId);
    } else {
      await apiFetch(`/api/goals/${goalId}`, { method: 'DELETE' });
    }
    showToast('Target tabungan dihapus.');
    await refreshDashboard();
  }

  async function handleDepositGoal(
    goalId: number,
    payload: {
      amount: number;
      date: string;
      sourceWalletId: number | null;
      recordTransfer: boolean;
      note: string;
    },
  ) {
    if (isSupabaseConfigured) {
      await supabaseDepositGoal(goalId, payload);
    } else {
      await apiFetch(`/api/goals/${goalId}/deposits`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    showToast('Setoran tabungan berhasil dicatat.');
    await refreshDashboard();
  }

  async function handleSaveBudget(payload: { category: string; monthlyLimit: number; monthKey: string }) {
    if (isSupabaseConfigured) {
      await supabaseSaveBudget(payload);
    } else {
      await apiFetch('/api/budgets', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    showToast(`Batas anggaran ${payload.category} diperbarui.`);
    await refreshDashboard();
  }

  async function handleSaveWallet(payload: {
    id?: number;
    name: string;
    type: WalletType;
    initialBalance: number;
    isLiability: boolean;
    colorToken: ColorToken;
  }) {
    if (isSupabaseConfigured) {
      await supabaseSaveWallet(payload);
      showToast(payload.id ? 'Dompet diperbarui.' : 'Dompet baru ditambahkan.');
    } else if (payload.id) {
      await apiFetch(`/api/wallets/${payload.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Dompet diperbarui.');
    } else {
      await apiFetch('/api/wallets', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Dompet baru ditambahkan.');
    }
    await refreshDashboard();
  }

  async function handleDeleteWallet(walletId: number) {
    if (isSupabaseConfigured) {
      await supabaseDeleteWallet(walletId);
    } else {
      await apiFetch(`/api/wallets/${walletId}`, { method: 'DELETE' });
    }
    showToast('Dompet dihapus.');
    await refreshDashboard();
  }

  async function handleCreateBill(payload: {
    name: string;
    amount: number;
    dueDay: number;
    category: string;
    walletId: number | null;
  }) {
    if (isSupabaseConfigured) {
      await supabaseCreateBill(payload);
    } else {
      await apiFetch('/api/bills', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    showToast('Pengingat tagihan ditambahkan.');
    await refreshDashboard();
  }

  async function handleDeleteBill(billId: number) {
    if (isSupabaseConfigured) {
      await supabaseDeleteBill(billId);
    } else {
      await apiFetch(`/api/bills/${billId}`, { method: 'DELETE' });
    }
    showToast('Pengingat tagihan dihapus.');
    await refreshDashboard();
  }

  function openQuickAdd(type: TransactionType = 'expense') {
    setEditingTx(null);
    setTxModalInitialType(type);
    setTxModalOpen(true);
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#0284C7]" />
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen w-full lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#DCE8F0] lg:bg-white/90 lg:backdrop-blur-md">
        <div className="flex h-16 items-center gap-3 px-6">
          <BrandMark className="h-8 w-8" />
          <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            SakuTenang
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Menu utama">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E0F2FE] text-[#075985] font-semibold'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="my-3 h-px bg-[#E2E8F0]" />

          {SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#DCFCE7] text-[#065F46] font-semibold'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-[#E2E8F0] p-4">
          <div className="px-1">
            <p className="truncate text-sm font-semibold text-[#0F172A]">{user.displayName}</p>
            <p className="truncate text-xs text-[#64748B]">
              {user.username ? `@${user.username}` : user.email}
            </p>
          </div>

          {confirmReset ? (
            <div className="rounded-xl bg-[#FEF3C7] p-2.5 text-xs text-[#92400E]">
              <p className="font-medium">Reset ke data contoh?</p>
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={handleResetDemo}
                  disabled={resetting}
                  className="flex-1 rounded-lg bg-[#D97706] py-1.5 font-semibold text-white"
                >
                  {resetting ? 'Proses...' : 'Ya, Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-lg bg-white py-1.5 font-medium text-[#334155]"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-[38px] w-full items-center gap-2 rounded-xl px-3 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Data Contoh</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[38px] w-full items-center gap-2 rounded-xl px-3 text-xs font-medium text-[#9F1239] hover:bg-[#FFE4E6]/70"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Mobile Compact Top Bar (52px) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#DCE8F0] bg-white/90 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span className="font-display text-base font-bold tracking-tight text-[#0F172A]">
              SakuTenang
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setHideBalances((v) => !v)}
              aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] hover:bg-[#F1F5F9]"
            >
              {hideBalances ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] hover:bg-[#F1F5F9]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Desktop Minimal Top Header */}
        <header className="hidden lg:flex lg:h-16 lg:items-center lg:justify-between lg:border-b lg:border-[#DCE8F0]/80 lg:bg-white/60 lg:px-8 lg:backdrop-blur-sm">
          <p className="font-display text-sm font-semibold text-[#334155]">
            {[...PRIMARY_NAV, ...SECONDARY_NAV].find((n) => n.id === activeTab)?.label ?? 'Dashboard'}
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0284C7] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0369A1] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Catat Transaksi
          </button>
        </header>

        {/* Scrollable Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
          {loadingData && !summary ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="h-48 animate-pulse rounded-2xl bg-white/80 lg:col-span-6" />
              <div className="h-48 animate-pulse rounded-2xl bg-white/80 lg:col-span-6" />
              <div className="h-64 animate-pulse rounded-2xl bg-white/80 lg:col-span-8" />
              <div className="h-64 animate-pulse rounded-2xl bg-white/80 lg:col-span-4" />
            </div>
          ) : summary ? (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  summary={summary}
                  hideBalances={hideBalances}
                  onTogglePrivacy={() => setHideBalances((v) => !v)}
                  onQuickAdd={openQuickAdd}
                  onOpenDeposit={(goal) => setDepositGoal(goal)}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'transactions' && (
                <TransactionsView
                  transactions={summary.transactions}
                  wallets={summary.wallets}
                  hideBalances={hideBalances}
                  onAdd={openQuickAdd}
                  onEdit={(tx) => {
                    setEditingTx(tx);
                    setTxModalOpen(true);
                  }}
                  onDelete={handleDeleteTransaction}
                />
              )}
              {activeTab === 'goals' && (
                <GoalsView
                  goals={summary.goals}
                  wallets={summary.wallets}
                  hideBalances={hideBalances}
                  onCreateGoal={handleCreateGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onOpenDeposit={(goal) => setDepositGoal(goal)}
                />
              )}
              {activeTab === 'budgets' && (
                <BudgetsView
                  monthKey={summary.monthKey}
                  budgets={summary.budgets}
                  hideBalances={hideBalances}
                  onSaveBudget={handleSaveBudget}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsView
                  summary={summary}
                  hideBalances={hideBalances}
                  onSaveWallet={handleSaveWallet}
                  onDeleteWallet={handleDeleteWallet}
                  onCreateBill={handleCreateBill}
                  onDeleteBill={handleDeleteBill}
                />
              )}
              {activeTab === 'insights' && (
                <InsightsView summary={summary} hideBalances={hideBalances} />
              )}
              {activeTab === 'deploy' && <DeployGuideView />}
            </>
          ) : null}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar with Prominent Center "+" Button */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#DCE8F0] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center px-1">
          {[
            PRIMARY_NAV[0],
            PRIMARY_NAV[1],
            null, // Center quick add "+"
            PRIMARY_NAV[2],
            PRIMARY_NAV[3],
          ].map((item, idx) => {
            if (!item) {
              return (
                <div key={`add-${idx}`} className="flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => openQuickAdd('expense')}
                    aria-label="Tambah transaksi baru"
                    className="-mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0284C7] text-white shadow-lg shadow-[#0284C7]/25 transition-transform active:scale-95"
                  >
                    <Plus className="h-6 w-6" />
                  </button>
                </div>
              );
            }
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  active ? 'text-[#0284C7] font-semibold' : 'text-[#64748B]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Drawer Menu for secondary pages & account actions */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ml-auto flex h-full w-72 flex-col bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
              <div>
                <p className="font-display text-sm font-bold text-[#0F172A]">{user.displayName}</p>
                <p className="text-xs text-[#64748B]">
                  {user.username ? `@${user.username}` : user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('reports');
                  setMobileMenuOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9]"
              >
                <Wallet className="h-4 w-4 text-[#0284C7]" />
                Dompet & Laporan
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('insights');
                  setMobileMenuOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9]"
              >
                <Sparkles className="h-4 w-4 text-[#059669]" />
                Saran AI
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('deploy');
                  setMobileMenuOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9]"
              >
                <CloudUpload className="h-4 w-4 text-[#0284C7]" />
                Panduan Deploy
              </button>
            </div>

            <div className="space-y-2 border-t border-[#E2E8F0] pt-4">
              {confirmReset ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    disabled={resetting}
                    className="min-h-[40px] flex-1 rounded-xl bg-[#D97706] text-xs font-semibold text-white"
                  >
                    Ya, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[40px] flex-1 rounded-xl bg-[#F1F5F9] text-xs font-medium text-[#334155]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Data Contoh
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#9F1239] hover:bg-[#FFE4E6]/70"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Create / Edit Modal */}
      {summary && (
        <TransactionModal
          open={txModalOpen}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
          }}
          wallets={summary.wallets}
          initialType={txModalInitialType}
          editingTx={editingTx}
          onSave={handleSaveTransaction}
        />
      )}

      {/* Savings Goal Deposit Modal */}
      {summary && (
        <GoalDepositModal
          open={Boolean(depositGoal)}
          goal={depositGoal}
          wallets={summary.wallets}
          onClose={() => setDepositGoal(null)}
          onDeposit={handleDepositGoal}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg lg:bottom-6 ${
            toast.tone === 'error'
              ? 'bg-[#9F1239] text-white'
              : 'bg-[#0F172A] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
