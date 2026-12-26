import { eq } from 'drizzle-orm';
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

export async function seedUserDemoData(userId: number, forceReset = false): Promise<boolean> {
  const existingWallets = await db
    .select({ id: wallets.id })
    .from(wallets)
    .where(eq(wallets.userId, userId))
    .limit(1);

  if (existingWallets.length > 0 && !forceReset) {
    return false;
  }

  const now = new Date();
  const currentMonthKey = getMonthKey(now);
  const currentDay = now.getDate();

  await db.transaction(async (tx) => {
    if (forceReset) {
      await tx.delete(goalDeposits).where(eq(goalDeposits.userId, userId));
      await tx.delete(transactions).where(eq(transactions.userId, userId));
      await tx.delete(recurringBills).where(eq(recurringBills.userId, userId));
      await tx.delete(budgets).where(eq(budgets.userId, userId));
      await tx.delete(savingsGoals).where(eq(savingsGoals.userId, userId));
      await tx.delete(wallets).where(eq(wallets.userId, userId));
      await tx.delete(aiMessages).where(eq(aiMessages.userId, userId));
    }

    // 4 Realistic Indonesian Wallets
    const insertedWallets = await tx
      .insert(wallets)
      .values([
        {
          userId,
          name: 'Kas Tunai',
          type: 'cash',
          initialBalance: 850000,
          isLiability: false,
          colorToken: 'sky',
        },
        {
          userId,
          name: 'Bank BCA Utama',
          type: 'bank',
          initialBalance: 12400000,
          isLiability: false,
          colorToken: 'teal',
        },
        {
          userId,
          name: 'GoPay & OVO',
          type: 'ewallet',
          initialBalance: 1450000,
          isLiability: false,
          colorToken: 'mint',
        },
        {
          userId,
          name: 'Deposito Terkunci',
          type: 'investment',
          initialBalance: 22000000,
          isLiability: false,
          colorToken: 'slate',
        },
      ])
      .returning();

    const cashWallet = insertedWallets[0];
    const bankWallet = insertedWallets[1];
    const ewallet = insertedWallets[2];
    const depositWallet = insertedWallets[3];

    // 3 Realistic Savings Goals
    const insertedGoals = await tx
      .insert(savingsGoals)
      .values([
        {
          userId,
          name: 'Dana Darurat',
          targetAmount: 30000000,
          deadline: monthsOffset(now, 10, 15),
          walletId: depositWallet.id,
          colorToken: 'mint',
        },
        {
          userId,
          name: 'Liburan ke Jepang',
          targetAmount: 18000000,
          deadline: monthsOffset(now, 8, 20),
          walletId: bankWallet.id,
          colorToken: 'sky',
        },
        {
          userId,
          name: 'Upgrade Laptop Kerja',
          targetAmount: 15000000,
          deadline: monthsOffset(now, 5, 10),
          walletId: depositWallet.id,
          colorToken: 'teal',
        },
      ])
      .returning();

    const emergencyGoal = insertedGoals[0];
    const japanGoal = insertedGoals[1];
    const laptopGoal = insertedGoals[2];

    // 14+ Transactions: Current month realistic activity + historical 5 months for Cashflow Analytics
    const thisMonthStartDay = (d: number) => {
      const target = Math.min(d, currentDay);
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(Math.max(1, target))}`;
    };

    const txRows = await tx
      .insert(transactions)
      .values([
        // Current month transactions (keep total in current month for clean budgets & top 4 donut)
        {
          userId,
          type: 'income',
          amount: 11500000,
          category: 'Gaji',
          walletId: bankWallet.id,
          date: thisMonthStartDay(1),
          note: 'Gaji bulanan perusahaan',
        },
        {
          userId,
          type: 'income',
          amount: 2400000,
          category: 'Freelance',
          walletId: bankWallet.id,
          date: thisMonthStartDay(5),
          note: 'Proyek desain UI klien Bandung',
        },
        {
          userId,
          type: 'expense',
          amount: 1150000,
          category: 'Tagihan',
          walletId: bankWallet.id,
          date: thisMonthStartDay(3),
          note: 'Sewa kamar & iuran lingkungan',
        },
        {
          userId,
          type: 'expense',
          amount: 920000,
          category: 'Makan & Minum',
          walletId: ewallet.id,
          date: thisMonthStartDay(4),
          note: 'Belanja bahan masakan mingguan',
        },
        {
          userId,
          type: 'transfer',
          amount: 1000000,
          category: 'Transfer',
          walletId: bankWallet.id,
          toWalletId: ewallet.id,
          date: thisMonthStartDay(6),
          note: 'Isi ulang saldo GoPay & OVO',
        },
        {
          userId,
          type: 'expense',
          amount: 540000,
          category: 'Transportasi',
          walletId: ewallet.id,
          date: thisMonthStartDay(Math.max(2, currentDay - 10)),
          note: 'BBM & langganan komuter',
        },
        {
          userId,
          type: 'expense',
          amount: 760000,
          category: 'Belanja',
          walletId: bankWallet.id,
          date: thisMonthStartDay(Math.max(2, currentDay - 7)),
          note: 'Perlengkapan rumah & meja kerja',
        },
        {
          userId,
          type: 'expense',
          amount: 860000,
          category: 'Hiburan',
          walletId: ewallet.id,
          date: thisMonthStartDay(Math.max(2, currentDay - 4)),
          note: 'Konser akhir pekan & kopi bersama teman',
        },
        {
          userId,
          type: 'expense',
          amount: 1180000,
          category: 'Makan & Minum',
          walletId: cashWallet.id,
          date: thisMonthStartDay(Math.max(2, currentDay - 2)),
          note: 'Makan siang kantor & makan keluarga',
        },
        {
          userId,
          type: 'transfer',
          amount: 2500000,
          category: 'Tabungan',
          walletId: bankWallet.id,
          toWalletId: depositWallet.id,
          goalId: emergencyGoal.id,
          date: thisMonthStartDay(Math.max(2, currentDay - 1)),
          note: 'Setoran rutin Dana Darurat',
        },
        // Previous 5 months for 6-month Cashflow Analytics
        {
          userId,
          type: 'income',
          amount: 11500000,
          category: 'Gaji',
          walletId: bankWallet.id,
          date: monthsOffset(now, -1, 1),
          note: 'Gaji bulan lalu',
        },
        {
          userId,
          type: 'expense',
          amount: 6450000,
          category: 'Makan & Minum',
          walletId: bankWallet.id,
          date: monthsOffset(now, -1, 14),
          note: 'Total kebutuhan bulanan',
        },
        {
          userId,
          type: 'income',
          amount: 12200000,
          category: 'Gaji',
          walletId: bankWallet.id,
          date: monthsOffset(now, -2, 1),
          note: 'Gaji & bonus proyek',
        },
        {
          userId,
          type: 'expense',
          amount: 5890000,
          category: 'Tagihan',
          walletId: bankWallet.id,
          date: monthsOffset(now, -2, 18),
          note: 'Kebutuhan rutin & tagihan',
        },
        {
          userId,
          type: 'income',
          amount: 11500000,
          category: 'Gaji',
          walletId: bankWallet.id,
          date: monthsOffset(now, -3, 1),
          note: 'Gaji bulanan',
        },
        {
          userId,
          type: 'expense',
          amount: 7100000,
          category: 'Belanja',
          walletId: bankWallet.id,
          date: monthsOffset(now, -3, 16),
          note: 'Kebutuhan rumah tangga & servis motor',
        },
        {
          userId,
          type: 'income',
          amount: 10900000,
          category: 'Gaji',
          walletId: bankWallet.id,
          date: monthsOffset(now, -4, 1),
          note: 'Gaji bulanan',
        },
        {
          userId,
          type: 'expense',
          amount: 5300000,
          category: 'Makan & Minum',
          walletId: ewallet.id,
          date: monthsOffset(now, -4, 12),
          note: 'Pengeluaran harian bulanan',
        },
        {
          userId,
          type: 'income',
          amount: 11200000,
          category: 'Gaji',
          walletId: bankWallet.id,
          date: monthsOffset(now, -5, 1),
          note: 'Gaji bulanan',
        },
        {
          userId,
          type: 'expense',
          amount: 6050000,
          category: 'Transportasi',
          walletId: bankWallet.id,
          date: monthsOffset(now, -5, 20),
          note: 'Pengeluaran rutin & transportasi',
        },
      ])
      .returning();

    const latestEmergencyTransfer = txRows.find((r) => r.goalId === emergencyGoal.id);

    // Goal deposits history
    await tx.insert(goalDeposits).values([
      {
        userId,
        goalId: emergencyGoal.id,
        walletId: depositWallet.id,
        amount: 8500000,
        date: monthsOffset(now, -2, 25),
        note: 'Saldo awal dana darurat',
      },
      {
        userId,
        goalId: emergencyGoal.id,
        walletId: depositWallet.id,
        amount: 3500000,
        date: monthsOffset(now, -1, 25),
        note: 'Alokasi akhir bulan lalu',
      },
      {
        userId,
        goalId: emergencyGoal.id,
        walletId: depositWallet.id,
        transactionId: latestEmergencyTransfer?.id ?? null,
        amount: 2500000,
        date: daysAgo(now, 1),
        note: 'Setoran rutin Dana Darurat',
      },
      {
        userId,
        goalId: japanGoal.id,
        walletId: bankWallet.id,
        amount: 4200000,
        date: monthsOffset(now, -2, 10),
        note: 'Bonus tengah tahun',
      },
      {
        userId,
        goalId: japanGoal.id,
        walletId: bankWallet.id,
        amount: 2200000,
        date: monthsOffset(now, -1, 10),
        note: 'Tabungan tiket pesawat',
      },
      {
        userId,
        goalId: laptopGoal.id,
        walletId: depositWallet.id,
        amount: 6800000,
        date: monthsOffset(now, -2, 5),
        note: 'Tabungan awal alat kerja',
      },
      {
        userId,
        goalId: laptopGoal.id,
        walletId: depositWallet.id,
        amount: 2500000,
        date: monthsOffset(now, -1, 5),
        note: 'Pendapatan proyek freelance',
      },
    ]);

    // 5 Monthly Budgets (demonstrating green <75%, amber 75-99%, red >=100%)
    await tx.insert(budgets).values([
      { userId, category: 'Makan & Minum', monthlyLimit: 2500000, monthKey: currentMonthKey }, // 2.1M = 84% Amber
      { userId, category: 'Transportasi', monthlyLimit: 900000, monthKey: currentMonthKey }, // 540K = 60% Green
      { userId, category: 'Tagihan', monthlyLimit: 1800000, monthKey: currentMonthKey }, // 1.15M = 64% Green
      { userId, category: 'Belanja', monthlyLimit: 1200000, monthKey: currentMonthKey }, // 760K = 63% Green
      { userId, category: 'Hiburan', monthlyLimit: 800000, monthKey: currentMonthKey }, // 860K = 107% Red
    ]);

    // Upcoming Recurring Bills (2 within 7 days from today!)
    const dayIn3 = new Date(now);
    dayIn3.setDate(now.getDate() + 3);
    const dayIn6 = new Date(now);
    dayIn6.setDate(now.getDate() + 6);
    const dayIn14 = new Date(now);
    dayIn14.setDate(now.getDate() + 14);

    await tx.insert(recurringBills).values([
      {
        userId,
        name: 'Internet Rumah (IndiHome)',
        amount: 375000,
        dueDay: dayIn3.getDate(),
        category: 'Tagihan',
        walletId: bankWallet.id,
      },
      {
        userId,
        name: 'Listrik & Air (PLN / PDAM)',
        amount: 520000,
        dueDay: dayIn6.getDate(),
        category: 'Tagihan',
        walletId: bankWallet.id,
      },
      {
        userId,
        name: 'Langganan Cloud & Musik',
        amount: 149000,
        dueDay: dayIn14.getDate(),
        category: 'Hiburan',
        walletId: ewallet.id,
      },
    ]);
  });

  return true;
}
