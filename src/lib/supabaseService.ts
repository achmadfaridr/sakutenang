import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type {
  BudgetRecord,
  ColorToken,
  DashboardSummary,
  GoalDepositRecord,
  RecurringBillRecord,
  SavingsGoalRecord,
  TransactionRecord,
  TransactionType,
  UserProfile,
  WalletRecord,
  WalletType,
} from '../shared/types';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi.');
  }
  return supabase;
}

function usernameToEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  return clean.includes('@') ? clean : `${clean}@sakutenang.app`;
}

function mapSupabaseError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'ID login atau password salah.';
  if (lower.includes('email not confirmed')) {
    return 'Email akun belum dikonfirmasi. Buka Supabase → Authentication → Providers → Email lalu matikan "Confirm email" untuk login langsung dengan ID & Password.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'ID login sudah terdaftar. Silakan gunakan tab Masuk atau pilih ID lain.';
  }
  if (lower.includes('password should be at least')) return 'Password minimal 6 karakter.';
  if (lower.includes('invalid api key')) return 'Key Supabase publik (VITE_SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_ANON_KEY) tidak valid.';
  return message;
}

function mapUser(sbUser: User): UserProfile {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const username =
    typeof meta['username'] === 'string'
      ? meta['username']
      : sbUser.email?.endsWith('@sakutenang.app')
        ? sbUser.email.replace('@sakutenang.app', '')
        : null;
  const displayName =
    typeof meta['display_name'] === 'string' && meta['display_name'].trim()
      ? meta['display_name']
      : typeof meta['full_name'] === 'string' && meta['full_name'].trim()
        ? meta['full_name']
        : username || sbUser.email?.split('@')[0] || 'Pengguna SakuTenang';

  const provider = sbUser.app_metadata?.provider === 'google' ? 'google' : 'password';

  return {
    id: 0,
    uid: sbUser.id,
    username,
    email: sbUser.email ?? '',
    displayName,
    authProvider: provider,
  };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

function daysAgo(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() - days);
  return formatDate(d);
}

function monthsOffset(base: Date, months: number, dayOfMonth: number): string {
  const d = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dayOfMonth, maxDay));
  return formatDate(d);
}

const MONTH_LABELS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function computeNextBillDue(dueDay: number, now: Date): { daysUntilDue: number; nextDueDate: string } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const maxThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let candidate = new Date(now.getFullYear(), now.getMonth(), Math.min(dueDay, maxThisMonth));
  if (candidate.getTime() < today.getTime()) {
    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const nextMonth = (now.getMonth() + 1) % 12;
    const maxNext = new Date(nextYear, nextMonth + 1, 0).getDate();
    candidate = new Date(nextYear, nextMonth, Math.min(dueDay, maxNext));
  }
  const daysUntilDue = Math.round((candidate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return { daysUntilDue, nextDueDate: formatDate(candidate) };
}

export async function supabaseRegister(
  username: string,
  password: string,
  displayName?: string,
): Promise<UserProfile> {
  const client = requireClient();
  const cleanUser = username.trim().toLowerCase();
  const email = usernameToEmail(cleanUser);
  const safeName = displayName?.trim() || username.trim();

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: cleanUser,
        display_name: safeName,
      },
    },
  });

  if (error) throw new Error(mapSupabaseError(error.message));
  if (!data.user) throw new Error('Gagal membuat akun di Supabase.');
  if (!data.session) {
    throw new Error(
      'Akun dibuat, namun Supabase meminta konfirmasi email. Buka Supabase → Authentication → Providers → Email lalu matikan "Confirm email", kemudian coba Masuk.',
    );
  }

  await client.from('profiles').upsert({
    id: data.user.id,
    username: cleanUser,
    display_name: safeName,
  });

  await supabaseSeedDemoData(data.user.id, false);
  return mapUser(data.user);
}

export async function supabaseLogin(username: string, password: string): Promise<UserProfile> {
  const client = requireClient();
  const email = usernameToEmail(username);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(mapSupabaseError(error.message));
  if (!data.user) throw new Error('Gagal masuk ke akun Supabase.');

  await supabaseSeedDemoData(data.user.id, false);
  return mapUser(data.user);
}

export async function supabaseLoginWithGoogle(): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseLogout(): Promise<void> {
  const client = requireClient();
  await client.auth.signOut();
}

export async function supabaseGetCurrentUser(): Promise<UserProfile | null> {
  const client = requireClient();
  const { data } = await client.auth.getSession();
  const sbUser = data.session?.user;
  if (!sbUser) return null;
  const profile = mapUser(sbUser);
  if (profile.authProvider === 'google') {
    await client.from('profiles').upsert({
      id: sbUser.id,
      username: profile.username,
      display_name: profile.displayName,
    });
  }
  await supabaseSeedDemoData(sbUser.id, false);
  return profile;
}

async function requireUid(): Promise<string> {
  const client = requireClient();
  const { data } = await client.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new Error('Sesi Supabase belum aktif. Silakan masuk terlebih dahulu.');
  return uid;
}

export async function supabaseSeedDemoData(userId: string, forceReset = false): Promise<void> {
  const client = requireClient();
  const { data: existing, error: checkErr } = await client
    .from('wallets')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (checkErr) {
    throw new Error(mapSupabaseError(checkErr.message));
  }
  if (existing && existing.length > 0 && !forceReset) return;

  if (forceReset) {
    await client.from('goal_deposits').delete().eq('user_id', userId);
    await client.from('transactions').delete().eq('user_id', userId);
    await client.from('recurring_bills').delete().eq('user_id', userId);
    await client.from('budgets').delete().eq('user_id', userId);
    await client.from('savings_goals').delete().eq('user_id', userId);
    await client.from('wallets').delete().eq('user_id', userId);
  }

  const now = new Date();
  const currentMonthKey = getMonthKey(now);
  const currentDay = now.getDate();

  const { data: insertedWallets, error: wErr } = await client
    .from('wallets')
    .insert([
      { user_id: userId, name: 'Kas Tunai', type: 'cash', initial_balance: 850000, is_liability: false, color_token: 'sky' },
      { user_id: userId, name: 'Bank BCA Utama', type: 'bank', initial_balance: 12400000, is_liability: false, color_token: 'teal' },
      { user_id: userId, name: 'GoPay & OVO', type: 'ewallet', initial_balance: 1450000, is_liability: false, color_token: 'mint' },
      { user_id: userId, name: 'Deposito Terkunci', type: 'investment', initial_balance: 22000000, is_liability: false, color_token: 'slate' },
    ])
    .select();

  if (wErr || !insertedWallets || insertedWallets.length < 4) {
    throw new Error(mapSupabaseError(wErr?.message ?? 'Gagal menyiapkan data dompet.'));
  }

  const cashW = insertedWallets[0];
  const bankW = insertedWallets[1];
  const ewallet = insertedWallets[2];
  const depositW = insertedWallets[3];

  const { data: insertedGoals, error: gErr } = await client
    .from('savings_goals')
    .insert([
      { user_id: userId, name: 'Dana Darurat', target_amount: 30000000, deadline: monthsOffset(now, 10, 15), wallet_id: depositW.id, color_token: 'mint' },
      { user_id: userId, name: 'Liburan ke Jepang', target_amount: 18000000, deadline: monthsOffset(now, 8, 20), wallet_id: bankW.id, color_token: 'sky' },
      { user_id: userId, name: 'Upgrade Laptop Kerja', target_amount: 15000000, deadline: monthsOffset(now, 5, 10), wallet_id: depositW.id, color_token: 'teal' },
    ])
    .select();

  if (gErr || !insertedGoals || insertedGoals.length < 3) {
    throw new Error(mapSupabaseError(gErr?.message ?? 'Gagal menyiapkan target tabungan.'));
  }

  const emergencyGoal = insertedGoals[0];
  const japanGoal = insertedGoals[1];
  const laptopGoal = insertedGoals[2];

  const thisMonthDay = (d: number) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(Math.max(1, Math.min(d, currentDay)))}`;

  const { data: txRows } = await client
    .from('transactions')
    .insert([
      { user_id: userId, type: 'income', amount: 11500000, category: 'Gaji', wallet_id: bankW.id, date: thisMonthDay(1), note: 'Gaji bulanan perusahaan' },
      { user_id: userId, type: 'income', amount: 2400000, category: 'Freelance', wallet_id: bankW.id, date: thisMonthDay(5), note: 'Proyek desain UI klien Bandung' },
      { user_id: userId, type: 'expense', amount: 1150000, category: 'Tagihan', wallet_id: bankW.id, date: thisMonthDay(3), note: 'Sewa kamar & iuran lingkungan' },
      { user_id: userId, type: 'expense', amount: 920000, category: 'Makan & Minum', wallet_id: ewallet.id, date: thisMonthDay(4), note: 'Belanja bahan masakan mingguan' },
      { user_id: userId, type: 'transfer', amount: 1000000, category: 'Transfer', wallet_id: bankW.id, to_wallet_id: ewallet.id, date: thisMonthDay(6), note: 'Isi ulang saldo GoPay & OVO' },
      { user_id: userId, type: 'expense', amount: 540000, category: 'Transportasi', wallet_id: ewallet.id, date: thisMonthDay(Math.max(2, currentDay - 10)), note: 'BBM & langganan komuter' },
      { user_id: userId, type: 'expense', amount: 760000, category: 'Belanja', wallet_id: bankW.id, date: thisMonthDay(Math.max(2, currentDay - 7)), note: 'Perlengkapan rumah & meja kerja' },
      { user_id: userId, type: 'expense', amount: 860000, category: 'Hiburan', wallet_id: ewallet.id, date: thisMonthDay(Math.max(2, currentDay - 4)), note: 'Konser akhir pekan & kopi bersama teman' },
      { user_id: userId, type: 'expense', amount: 1180000, category: 'Makan & Minum', wallet_id: cashW.id, date: thisMonthDay(Math.max(2, currentDay - 2)), note: 'Makan siang kantor & makan keluarga' },
      { user_id: userId, type: 'transfer', amount: 2500000, category: 'Tabungan', wallet_id: bankW.id, to_wallet_id: depositW.id, goal_id: emergencyGoal.id, date: thisMonthDay(Math.max(2, currentDay - 1)), note: 'Setoran rutin Dana Darurat' },
      { user_id: userId, type: 'income', amount: 11500000, category: 'Gaji', wallet_id: bankW.id, date: monthsOffset(now, -1, 1), note: 'Gaji bulan lalu' },
      { user_id: userId, type: 'expense', amount: 6450000, category: 'Makan & Minum', wallet_id: bankW.id, date: monthsOffset(now, -1, 14), note: 'Total kebutuhan bulanan' },
      { user_id: userId, type: 'income', amount: 12200000, category: 'Gaji', wallet_id: bankW.id, date: monthsOffset(now, -2, 1), note: 'Gaji & bonus proyek' },
      { user_id: userId, type: 'expense', amount: 5890000, category: 'Tagihan', wallet_id: bankW.id, date: monthsOffset(now, -2, 18), note: 'Kebutuhan rutin & tagihan' },
      { user_id: userId, type: 'income', amount: 11500000, category: 'Gaji', wallet_id: bankW.id, date: monthsOffset(now, -3, 1), note: 'Gaji bulanan' },
      { user_id: userId, type: 'expense', amount: 7100000, category: 'Belanja', wallet_id: bankW.id, date: monthsOffset(now, -3, 16), note: 'Kebutuhan rumah tangga & servis motor' },
      { user_id: userId, type: 'income', amount: 10900000, category: 'Gaji', wallet_id: bankW.id, date: monthsOffset(now, -4, 1), note: 'Gaji bulanan' },
      { user_id: userId, type: 'expense', amount: 5300000, category: 'Makan & Minum', wallet_id: ewallet.id, date: monthsOffset(now, -4, 12), note: 'Pengeluaran harian bulanan' },
      { user_id: userId, type: 'income', amount: 11200000, category: 'Gaji', wallet_id: bankW.id, date: monthsOffset(now, -5, 1), note: 'Gaji bulanan' },
      { user_id: userId, type: 'expense', amount: 6050000, category: 'Transportasi', wallet_id: bankW.id, date: monthsOffset(now, -5, 20), note: 'Pengeluaran rutin & transportasi' },
    ])
    .select();

  const latestEmergencyTx = (txRows ?? []).find((r) => r.goal_id === emergencyGoal.id);

  await client.from('goal_deposits').insert([
    { user_id: userId, goal_id: emergencyGoal.id, wallet_id: depositW.id, amount: 8500000, date: monthsOffset(now, -2, 25), note: 'Saldo awal dana darurat' },
    { user_id: userId, goal_id: emergencyGoal.id, wallet_id: depositW.id, amount: 3500000, date: monthsOffset(now, -1, 25), note: 'Alokasi akhir bulan lalu' },
    { user_id: userId, goal_id: emergencyGoal.id, wallet_id: depositW.id, transaction_id: latestEmergencyTx?.id ?? null, amount: 2500000, date: daysAgo(now, 1), note: 'Setoran rutin Dana Darurat' },
    { user_id: userId, goal_id: japanGoal.id, wallet_id: bankW.id, amount: 4200000, date: monthsOffset(now, -2, 10), note: 'Bonus tengah tahun' },
    { user_id: userId, goal_id: japanGoal.id, wallet_id: bankW.id, amount: 2200000, date: monthsOffset(now, -1, 10), note: 'Tabungan tiket pesawat' },
    { user_id: userId, goal_id: laptopGoal.id, wallet_id: depositW.id, amount: 6800000, date: monthsOffset(now, -2, 5), note: 'Tabungan awal alat kerja' },
    { user_id: userId, goal_id: laptopGoal.id, wallet_id: depositW.id, amount: 2500000, date: monthsOffset(now, -1, 5), note: 'Pendapatan proyek freelance' },
  ]);

  await client.from('budgets').insert([
    { user_id: userId, category: 'Makan & Minum', monthly_limit: 2500000, month_key: currentMonthKey },
    { user_id: userId, category: 'Transportasi', monthly_limit: 900000, month_key: currentMonthKey },
    { user_id: userId, category: 'Tagihan', monthly_limit: 1800000, month_key: currentMonthKey },
    { user_id: userId, category: 'Belanja', monthly_limit: 1200000, month_key: currentMonthKey },
    { user_id: userId, category: 'Hiburan', monthly_limit: 800000, month_key: currentMonthKey },
  ]);

  const d3 = new Date(now);
  d3.setDate(now.getDate() + 3);
  const d6 = new Date(now);
  d6.setDate(now.getDate() + 6);
  const d14 = new Date(now);
  d14.setDate(now.getDate() + 14);

  await client.from('recurring_bills').insert([
    { user_id: userId, name: 'Internet Rumah (IndiHome)', amount: 375000, due_day: d3.getDate(), category: 'Tagihan', wallet_id: bankW.id },
    { user_id: userId, name: 'Listrik & Air (PLN / PDAM)', amount: 520000, due_day: d6.getDate(), category: 'Tagihan', wallet_id: bankW.id },
    { user_id: userId, name: 'Langganan Cloud & Musik', amount: 149000, due_day: d14.getDate(), category: 'Hiburan', wallet_id: ewallet.id },
  ]);
}

export async function supabaseGetDashboardSummary(requestedMonth?: string): Promise<DashboardSummary> {
  const client = requireClient();
  const userId = await requireUid();
  const now = new Date();
  const monthKey = requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : getMonthKey(now);

  const [wRes, txRes, gRes, depRes, bRes, billRes] = await Promise.all([
    client.from('wallets').select('*').eq('user_id', userId).order('id', { ascending: true }),
    client.from('transactions').select('*').eq('user_id', userId).order('date', { ascending: false }).order('id', { ascending: false }),
    client.from('savings_goals').select('*').eq('user_id', userId).order('id', { ascending: true }),
    client.from('goal_deposits').select('*').eq('user_id', userId).order('date', { ascending: false }).order('id', { ascending: false }),
    client.from('budgets').select('*').eq('user_id', userId).eq('month_key', monthKey).order('id', { ascending: true }),
    client.from('recurring_bills').select('*').eq('user_id', userId).order('due_day', { ascending: true }),
  ]);

  const anyErr = wRes.error || txRes.error || gRes.error || depRes.error || bRes.error || billRes.error;
  if (anyErr) throw new Error(mapSupabaseError(anyErr.message));

  const walletRows = wRes.data ?? [];
  const txRows = txRes.data ?? [];
  const goalRows = gRes.data ?? [];
  const depositRows = depRes.data ?? [];
  const budgetRows = bRes.data ?? [];
  const billRows = billRes.data ?? [];

  const balanceMap = new Map<number, number>();
  const walletNameMap = new Map<number, string>();
  for (const w of walletRows) {
    balanceMap.set(Number(w.id), Number(w.initial_balance));
    walletNameMap.set(Number(w.id), String(w.name));
  }

  for (const tx of txRows) {
    const amt = Number(tx.amount);
    const wId = Number(tx.wallet_id);
    if (tx.type === 'income') {
      balanceMap.set(wId, (balanceMap.get(wId) ?? 0) + amt);
    } else if (tx.type === 'expense') {
      balanceMap.set(wId, (balanceMap.get(wId) ?? 0) - amt);
    } else if (tx.type === 'transfer') {
      balanceMap.set(wId, (balanceMap.get(wId) ?? 0) - amt);
      if (tx.to_wallet_id) {
        const toId = Number(tx.to_wallet_id);
        balanceMap.set(toId, (balanceMap.get(toId) ?? 0) + amt);
      }
    }
  }

  const mappedWallets: WalletRecord[] = walletRows.map((w) => ({
    id: Number(w.id),
    name: String(w.name),
    type: w.type as WalletType,
    initialBalance: Number(w.initial_balance),
    currentBalance: balanceMap.get(Number(w.id)) ?? 0,
    isLiability: Boolean(w.is_liability),
    colorToken: w.color_token as ColorToken,
  }));

  let totalAssets = 0;
  let totalLiabilities = 0;
  for (const w of mappedWallets) {
    if (w.isLiability) totalLiabilities += Math.abs(w.currentBalance);
    else totalAssets += w.currentBalance;
  }

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  const catExpense = new Map<string, number>();

  for (const tx of txRows) {
    if (!String(tx.date).startsWith(monthKey)) continue;
    const amt = Number(tx.amount);
    if (tx.type === 'income') monthlyIncome += amt;
    else if (tx.type === 'expense') {
      monthlyExpense += amt;
      const cat = String(tx.category);
      catExpense.set(cat, (catExpense.get(cat) ?? 0) + amt);
    }
  }

  const netCashflow = monthlyIncome - monthlyExpense;
  const savingsRate = monthlyIncome > 0 ? Math.round((netCashflow / monthlyIncome) * 100) : 0;

  const topExpenseCategories = Array.from(catExpense.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: monthlyExpense > 0 ? Math.round((amount / monthlyExpense) * 100) : 0,
    }));

  const cashflow6Months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mk = getMonthKey(d);
    let inc = 0;
    let exp = 0;
    for (const tx of txRows) {
      if (!String(tx.date).startsWith(mk)) continue;
      if (tx.type === 'income') inc += Number(tx.amount);
      else if (tx.type === 'expense') exp += Number(tx.amount);
    }
    cashflow6Months.push({
      label: `${MONTH_LABELS_ID[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
      monthKey: mk,
      income: inc,
      expense: exp,
    });
  }

  const dailyMap = new Map<string, { income: number; expense: number }>();
  for (const tx of txRows) {
    if (tx.type === 'transfer') continue;
    const ds = String(tx.date);
    const entry = dailyMap.get(ds) ?? { income: 0, expense: 0 };
    if (tx.type === 'income') entry.income += Number(tx.amount);
    else if (tx.type === 'expense') entry.expense += Number(tx.amount);
    dailyMap.set(ds, entry);
  }
  const cashflow30Days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const ds = formatDate(d);
    const entry = dailyMap.get(ds) ?? { income: 0, expense: 0 };
    cashflow30Days.push({
      label: `${d.getDate()} ${MONTH_LABELS_ID[d.getMonth()]}`,
      date: ds,
      income: entry.income,
      expense: entry.expense,
    });
  }

  const mappedTransactions: TransactionRecord[] = txRows.map((tx) => ({
    id: Number(tx.id),
    type: tx.type as TransactionType,
    amount: Number(tx.amount),
    category: String(tx.category),
    walletId: Number(tx.wallet_id),
    toWalletId: tx.to_wallet_id ? Number(tx.to_wallet_id) : null,
    goalId: tx.goal_id ? Number(tx.goal_id) : null,
    date: String(tx.date),
    note: String(tx.note ?? ''),
    walletName: walletNameMap.get(Number(tx.wallet_id)) ?? 'Dompet',
    toWalletName: tx.to_wallet_id ? walletNameMap.get(Number(tx.to_wallet_id)) ?? 'Dompet' : null,
  }));

  const depByGoal = new Map<number, GoalDepositRecord[]>();
  for (const dep of depositRows) {
    const gId = Number(dep.goal_id);
    const list = depByGoal.get(gId) ?? [];
    list.push({
      id: Number(dep.id),
      goalId: gId,
      walletId: dep.wallet_id ? Number(dep.wallet_id) : null,
      transactionId: dep.transaction_id ? Number(dep.transaction_id) : null,
      amount: Number(dep.amount),
      date: String(dep.date),
      note: String(dep.note ?? ''),
      walletName: dep.wallet_id ? walletNameMap.get(Number(dep.wallet_id)) : undefined,
    });
    depByGoal.set(gId, list);
  }

  const mappedGoals: SavingsGoalRecord[] = goalRows.map((g) => {
    const deps = depByGoal.get(Number(g.id)) ?? [];
    return {
      id: Number(g.id),
      name: String(g.name),
      targetAmount: Number(g.target_amount),
      currentAmount: deps.reduce((a, item) => a + item.amount, 0),
      deadline: String(g.deadline),
      walletId: g.wallet_id ? Number(g.wallet_id) : null,
      walletName: g.wallet_id ? walletNameMap.get(Number(g.wallet_id)) : undefined,
      colorToken: g.color_token as ColorToken,
      deposits: deps,
    };
  });

  const mappedBudgets: BudgetRecord[] = budgetRows.map((b) => ({
    id: Number(b.id),
    category: String(b.category),
    monthlyLimit: Number(b.monthly_limit),
    monthKey: String(b.month_key),
    spent: catExpense.get(String(b.category)) ?? 0,
  }));

  const mappedBills: RecurringBillRecord[] = billRows
    .map((bill) => {
      const { daysUntilDue, nextDueDate } = computeNextBillDue(Number(bill.due_day), now);
      return {
        id: Number(bill.id),
        name: String(bill.name),
        amount: Number(bill.amount),
        dueDay: Number(bill.due_day),
        category: String(bill.category),
        walletId: bill.wallet_id ? Number(bill.wallet_id) : null,
        walletName: bill.wallet_id ? walletNameMap.get(Number(bill.wallet_id)) : undefined,
        daysUntilDue,
        nextDueDate,
      };
    })
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  return {
    monthKey,
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    monthlyIncome,
    monthlyExpense,
    netCashflow,
    savingsRate,
    wallets: mappedWallets,
    transactions: mappedTransactions,
    goals: mappedGoals,
    budgets: mappedBudgets,
    bills: mappedBills,
    cashflow6Months,
    cashflow30Days,
    topExpenseCategories,
  };
}

export async function supabaseResetDemo(): Promise<DashboardSummary> {
  const uid = await requireUid();
  await supabaseSeedDemoData(uid, true);
  return supabaseGetDashboardSummary();
}

export async function supabaseSaveTransaction(payload: {
  id?: number;
  type: TransactionType;
  amount: number;
  category: string;
  walletId: number;
  toWalletId: number | null;
  date: string;
  note: string;
}): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const row = {
    user_id: uid,
    type: payload.type,
    amount: Math.round(payload.amount),
    category: payload.type === 'transfer' ? 'Transfer' : payload.category,
    wallet_id: payload.walletId,
    to_wallet_id: payload.type === 'transfer' ? payload.toWalletId : null,
    date: payload.date,
    note: payload.note,
  };
  const { error } = payload.id
    ? await client.from('transactions').update(row).eq('id', payload.id).eq('user_id', uid)
    : await client.from('transactions').insert(row);
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseDeleteTransaction(txId: number): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('transactions').delete().eq('id', txId).eq('user_id', uid);
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseCreateGoal(payload: {
  name: string;
  targetAmount: number;
  deadline: string;
  walletId: number | null;
  colorToken: ColorToken;
}): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('savings_goals').insert({
    user_id: uid,
    name: payload.name,
    target_amount: Math.round(payload.targetAmount),
    deadline: payload.deadline,
    wallet_id: payload.walletId,
    color_token: payload.colorToken,
  });
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseDeleteGoal(goalId: number): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('savings_goals').delete().eq('id', goalId).eq('user_id', uid);
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseDepositGoal(
  goalId: number,
  payload: {
    amount: number;
    date: string;
    sourceWalletId: number | null;
    recordTransfer: boolean;
    note: string;
  },
): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { data: goal } = await client
    .from('savings_goals')
    .select('id, name, wallet_id')
    .eq('id', goalId)
    .eq('user_id', uid)
    .single();
  if (!goal) throw new Error('Target tabungan tidak ditemukan.');

  let txId: number | null = null;
  const amount = Math.round(payload.amount);
  if (payload.recordTransfer && payload.sourceWalletId && goal.wallet_id && payload.sourceWalletId !== goal.wallet_id) {
    const { data: createdTx } = await client
      .from('transactions')
      .insert({
        user_id: uid,
        type: 'transfer',
        amount,
        category: 'Tabungan',
        wallet_id: payload.sourceWalletId,
        to_wallet_id: goal.wallet_id,
        goal_id: goal.id,
        date: payload.date,
        note: payload.note || `Setoran ${goal.name}`,
      })
      .select('id')
      .single();
    txId = createdTx?.id ? Number(createdTx.id) : null;
  }

  const { error } = await client.from('goal_deposits').insert({
    user_id: uid,
    goal_id: goal.id,
    wallet_id: goal.wallet_id ?? payload.sourceWalletId ?? null,
    transaction_id: txId,
    amount,
    date: payload.date,
    note: payload.note || `Setoran ke ${goal.name}`,
  });
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseSaveBudget(payload: {
  category: string;
  monthlyLimit: number;
  monthKey: string;
}): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('budgets').upsert(
    {
      user_id: uid,
      category: payload.category,
      monthly_limit: Math.round(payload.monthlyLimit),
      month_key: payload.monthKey,
    },
    { onConflict: 'user_id,category,month_key' },
  );
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseSaveWallet(payload: {
  id?: number;
  name: string;
  type: WalletType;
  initialBalance: number;
  isLiability: boolean;
  colorToken: ColorToken;
}): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const row = {
    user_id: uid,
    name: payload.name,
    type: payload.type,
    initial_balance: Math.round(payload.initialBalance),
    is_liability: payload.isLiability,
    color_token: payload.colorToken,
  };
  const { error } = payload.id
    ? await client.from('wallets').update(row).eq('id', payload.id).eq('user_id', uid)
    : await client.from('wallets').insert(row);
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseDeleteWallet(walletId: number): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('wallets').delete().eq('id', walletId).eq('user_id', uid);
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseCreateBill(payload: {
  name: string;
  amount: number;
  dueDay: number;
  category: string;
  walletId: number | null;
}): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('recurring_bills').insert({
    user_id: uid,
    name: payload.name,
    amount: Math.round(payload.amount),
    due_day: payload.dueDay,
    category: payload.category,
    wallet_id: payload.walletId,
  });
  if (error) throw new Error(mapSupabaseError(error.message));
}

export async function supabaseDeleteBill(billId: number): Promise<void> {
  const client = requireClient();
  const uid = await requireUid();
  const { error } = await client.from('recurring_bills').delete().eq('id', billId).eq('user_id', uid);
  if (error) throw new Error(mapSupabaseError(error.message));
}
