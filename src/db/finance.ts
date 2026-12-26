import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiMessages,
  budgets,
  goalDeposits,
  recurringBills,
  savingsGoals,
  transactions,
  wallets,
} from './schema.ts';
import type {
  AiMessageRecord,
  BudgetRecord,
  ColorToken,
  DashboardSummary,
  GoalDepositRecord,
  RecurringBillRecord,
  SavingsGoalRecord,
  TransactionRecord,
  TransactionType,
  WalletRecord,
  WalletType,
} from '../shared/types.ts';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function getMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const MONTH_LABELS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function computeNextBillDue(dueDay: number, now: Date): { daysUntilDue: number; nextDueDate: string } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const maxThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let candidate = new Date(now.getFullYear(), now.getMonth(), Math.min(dueDay, maxThisMonth));

  if (candidate.getTime() < today.getTime()) {
    const nextMonthYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const nextMonthIdx = (now.getMonth() + 1) % 12;
    const maxNextMonth = new Date(nextMonthYear, nextMonthIdx + 1, 0).getDate();
    candidate = new Date(nextMonthYear, nextMonthIdx, Math.min(dueDay, maxNextMonth));
  }

  const diffMs = candidate.getTime() - today.getTime();
  const daysUntilDue = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return { daysUntilDue, nextDueDate: formatDate(candidate) };
}

export async function getDashboardSummary(userId: number, requestedMonth?: string): Promise<DashboardSummary> {
  try {
    const now = new Date();
    const monthKey =
      requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : getMonthKey(now);

    const [walletRows, txRows, goalRows, depositRows, budgetRows, billRows] = await Promise.all([
      db.select().from(wallets).where(eq(wallets.userId, userId)).orderBy(asc(wallets.id)),
      db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, userId))
        .orderBy(desc(transactions.date), desc(transactions.id)),
      db.select().from(savingsGoals).where(eq(savingsGoals.userId, userId)).orderBy(asc(savingsGoals.id)),
      db
        .select()
        .from(goalDeposits)
        .where(eq(goalDeposits.userId, userId))
        .orderBy(desc(goalDeposits.date), desc(goalDeposits.id)),
      db
        .select()
        .from(budgets)
        .where(and(eq(budgets.userId, userId), eq(budgets.monthKey, monthKey)))
        .orderBy(asc(budgets.id)),
      db.select().from(recurringBills).where(eq(recurringBills.userId, userId)).orderBy(asc(recurringBills.dueDay)),
    ]);

    // Calculate live wallet balances accurately (transfers never inflate income/expense)
    const balanceMap = new Map<number, number>();
    const walletNameMap = new Map<number, string>();
    for (const w of walletRows) {
      balanceMap.set(w.id, Number(w.initialBalance));
      walletNameMap.set(w.id, w.name);
    }

    for (const tx of txRows) {
      const amt = Number(tx.amount);
      if (tx.type === 'income') {
        balanceMap.set(tx.walletId, (balanceMap.get(tx.walletId) ?? 0) + amt);
      } else if (tx.type === 'expense') {
        balanceMap.set(tx.walletId, (balanceMap.get(tx.walletId) ?? 0) - amt);
      } else if (tx.type === 'transfer') {
        balanceMap.set(tx.walletId, (balanceMap.get(tx.walletId) ?? 0) - amt);
        if (tx.toWalletId) {
          balanceMap.set(tx.toWalletId, (balanceMap.get(tx.toWalletId) ?? 0) + amt);
        }
      }
    }

    const mappedWallets: WalletRecord[] = walletRows.map((w) => ({
      id: w.id,
      name: w.name,
      type: w.type as WalletType,
      initialBalance: Number(w.initialBalance),
      currentBalance: balanceMap.get(w.id) ?? 0,
      isLiability: w.isLiability,
      colorToken: w.colorToken as ColorToken,
    }));

    let totalAssets = 0;
    let totalLiabilities = 0;
    for (const w of mappedWallets) {
      if (w.isLiability) {
        totalLiabilities += Math.abs(w.currentBalance);
      } else {
        totalAssets += w.currentBalance;
      }
    }
    const netWorth = totalAssets - totalLiabilities;

    // Monthly Income / Expense (strictly excluding transfers)
    let monthlyIncome = 0;
    let monthlyExpense = 0;
    const categoryExpenseMap = new Map<string, number>();

    for (const tx of txRows) {
      if (!tx.date.startsWith(monthKey)) continue;
      const amt = Number(tx.amount);
      if (tx.type === 'income') {
        monthlyIncome += amt;
      } else if (tx.type === 'expense') {
        monthlyExpense += amt;
        categoryExpenseMap.set(tx.category, (categoryExpenseMap.get(tx.category) ?? 0) + amt);
      }
    }

    const netCashflow = monthlyIncome - monthlyExpense;
    const savingsRate = monthlyIncome > 0 ? Math.round((netCashflow / monthlyIncome) * 100) : 0;

    // Top 4 Expense Categories
    const sortedCats = Array.from(categoryExpenseMap.entries()).sort((a, b) => b[1] - a[1]);
    const top4 = sortedCats.slice(0, 4).map(([category, amount]) => ({
      category,
      amount,
      percentage: monthlyExpense > 0 ? Math.round((amount / monthlyExpense) * 100) : 0,
    }));

    // 6-Month Cashflow Analytics
    const cashflow6Months: Array<{ label: string; monthKey: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = getMonthKey(d);
      const label = `${MONTH_LABELS_ID[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
      let inc = 0;
      let exp = 0;
      for (const tx of txRows) {
        if (!tx.date.startsWith(mk)) continue;
        if (tx.type === 'income') inc += Number(tx.amount);
        else if (tx.type === 'expense') exp += Number(tx.amount);
      }
      cashflow6Months.push({ label, monthKey: mk, income: inc, expense: exp });
    }

    // 30-Day Cashflow Analytics
    const cashflow30Days: Array<{ label: string; date: string; income: number; expense: number }> = [];
    const dailyMap = new Map<string, { income: number; expense: number }>();
    for (const tx of txRows) {
      if (tx.type === 'transfer') continue;
      const entry = dailyMap.get(tx.date) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') entry.income += Number(tx.amount);
      else if (tx.type === 'expense') entry.expense += Number(tx.amount);
      dailyMap.set(tx.date, entry);
    }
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

    // Map transactions
    const mappedTransactions: TransactionRecord[] = txRows.map((tx) => ({
      id: tx.id,
      type: tx.type as TransactionType,
      amount: Number(tx.amount),
      category: tx.category,
      walletId: tx.walletId,
      toWalletId: tx.toWalletId,
      goalId: tx.goalId,
      date: tx.date,
      note: tx.note,
      walletName: walletNameMap.get(tx.walletId) ?? 'Dompet',
      toWalletName: tx.toWalletId ? walletNameMap.get(tx.toWalletId) ?? 'Dompet' : null,
    }));

    // Map goals with deposit history
    const depositsByGoal = new Map<number, GoalDepositRecord[]>();
    for (const dep of depositRows) {
      const list = depositsByGoal.get(dep.goalId) ?? [];
      list.push({
        id: dep.id,
        goalId: dep.goalId,
        walletId: dep.walletId,
        transactionId: dep.transactionId,
        amount: Number(dep.amount),
        date: dep.date,
        note: dep.note,
        walletName: dep.walletId ? walletNameMap.get(dep.walletId) : undefined,
      });
      depositsByGoal.set(dep.goalId, list);
    }

    const mappedGoals: SavingsGoalRecord[] = goalRows.map((g) => {
      const deposits = depositsByGoal.get(g.id) ?? [];
      const currentAmount = deposits.reduce((acc, item) => acc + item.amount, 0);
      return {
        id: g.id,
        name: g.name,
        targetAmount: Number(g.targetAmount),
        currentAmount,
        deadline: g.deadline,
        walletId: g.walletId,
        walletName: g.walletId ? walletNameMap.get(g.walletId) : undefined,
        colorToken: g.colorToken as ColorToken,
        deposits,
      };
    });

    // Map budgets with actual monthly spent
    const mappedBudgets: BudgetRecord[] = budgetRows.map((b) => ({
      id: b.id,
      category: b.category,
      monthlyLimit: Number(b.monthlyLimit),
      monthKey: b.monthKey,
      spent: categoryExpenseMap.get(b.category) ?? 0,
    }));

    // Map recurring bills sorted by nearest due date
    const mappedBills: RecurringBillRecord[] = billRows
      .map((bill) => {
        const { daysUntilDue, nextDueDate } = computeNextBillDue(bill.dueDay, now);
        return {
          id: bill.id,
          name: bill.name,
          amount: Number(bill.amount),
          dueDay: bill.dueDay,
          category: bill.category,
          walletId: bill.walletId,
          walletName: bill.walletId ? walletNameMap.get(bill.walletId) : undefined,
          daysUntilDue,
          nextDueDate,
        };
      })
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    return {
      monthKey,
      totalAssets,
      totalLiabilities,
      netWorth,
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
      topExpenseCategories: top4,
    };
  } catch (error) {
    console.error('Database dashboard query failed:', error);
    throw new Error('Gagal memuat ringkasan keuangan. Silakan coba lagi.', { cause: error });
  }
}

export async function getAiChatHistory(userId: number): Promise<AiMessageRecord[]> {
  try {
    const rows = await db
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.userId, userId))
      .orderBy(asc(aiMessages.id))
      .limit(30);

    return rows.map((r) => ({
      id: r.id,
      role: r.role as 'user' | 'assistant',
      content: r.content,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Failed to fetch AI chat history:', error);
    throw new Error('Gagal memuat riwayat saran AI.', { cause: error });
  }
}

export async function saveAiMessage(
  userId: number,
  role: 'user' | 'assistant',
  content: string,
): Promise<AiMessageRecord> {
  try {
    const inserted = await db
      .insert(aiMessages)
      .values({ userId, role, content })
      .returning();
    const r = inserted[0];
    return {
      id: r.id,
      role: r.role as 'user' | 'assistant',
      content: r.content,
      createdAt: r.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to save AI message:', error);
    throw new Error('Gagal menyimpan pesan AI.', { cause: error });
  }
}

export function buildFinanceSnapshotText(summary: DashboardSummary): string {
  const fmt = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
  const budgetLines = summary.budgets
    .map((b) => {
      const pct = b.monthlyLimit > 0 ? Math.round((b.spent / b.monthlyLimit) * 100) : 0;
      return `- ${b.category}: terpakai ${fmt(b.spent)} dari batas ${fmt(b.monthlyLimit)} (${pct}%)`;
    })
    .join('\n');

  const goalLines = summary.goals
    .map((g) => {
      const pct = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
      return `- ${g.name}: ${fmt(g.currentAmount)} / ${fmt(g.targetAmount)} (${pct}%), tenggat ${g.deadline}`;
    })
    .join('\n');

  const upcomingBills = summary.bills
    .filter((b) => b.daysUntilDue <= 14)
    .map((b) => `- ${b.name}: ${fmt(b.amount)} (jatuh tempo ${b.daysUntilDue === 0 ? 'hari ini' : `${b.daysUntilDue} hari lagi`})`)
    .join('\n');

  const topCats = summary.topExpenseCategories
    .map((c) => `- ${c.category}: ${fmt(c.amount)} (${c.percentage}%)`)
    .join('\n');

  return [
    `Periode: ${summary.monthKey}`,
    `Kekayaan Bersih: ${fmt(summary.netWorth)} (Aset: ${fmt(summary.totalAssets)}, Utang: ${fmt(summary.totalLiabilities)})`,
    `Pemasukan Bulan Ini: ${fmt(summary.monthlyIncome)}`,
    `Pengeluaran Bulan Ini: ${fmt(summary.monthlyExpense)}`,
    `Arus Kas Bersih: ${fmt(summary.netCashflow)}`,
    `Rasio Tabungan (Savings Rate): ${summary.savingsRate}%`,
    '',
    'Kategori Pengeluaran Terbesar:',
    topCats || '- Belum ada pengeluaran bulan ini',
    '',
    'Status Anggaran:',
    budgetLines || '- Belum ada anggaran diatur',
    '',
    'Target Tabungan:',
    goalLines || '- Belum ada target tabungan',
    '',
    'Tagihan Mendekati Jatuh Tempo (14 hari):',
    upcomingBills || '- Tidak ada tagihan dekat',
  ].join('\n');
}
