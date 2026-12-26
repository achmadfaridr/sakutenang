import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { and, eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  aiMessages,
  authSessions,
  budgets,
  goalDeposits,
  recurringBills,
  savingsGoals,
  transactions,
  users,
  wallets,
} from './src/db/schema.ts';
import { seedUserDemoData } from './src/db/seed.ts';
import {
  buildFinanceSnapshotText,
  getAiChatHistory,
  getDashboardSummary,
  saveAiMessage,
} from './src/db/finance.ts';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './src/lib/crypto.ts';
import { ai, GEMINI_MODEL } from './src/lib/gemini.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Validation Schemas
const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'ID login minimal 3 karakter.')
    .max(32, 'ID login maksimal 32 karakter.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'ID login hanya boleh berisi huruf, angka, titik, garis bawah, atau strip.'),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(128),
  displayName: z.string().trim().min(2, 'Nama tampilan minimal 2 karakter.').max(60).optional(),
});

const loginSchema = z.object({
  username: z.string().trim().min(1, 'ID login wajib diisi.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

const walletSchema = z.object({
  name: z.string().trim().min(1, 'Nama dompet wajib diisi.').max(60),
  type: z.enum(['cash', 'bank', 'ewallet', 'investment']),
  initialBalance: z.number().finite().min(-10_000_000_000_000).max(10_000_000_000_000),
  isLiability: z.boolean().optional(),
  colorToken: z.enum(['sky', 'mint', 'teal', 'slate', 'amber', 'rose']).optional(),
});

const transactionSchema = z.object({
  type: z.enum(['income', 'expense', 'transfer']),
  amount: z.number().finite().positive('Nominal harus lebih dari 0.').max(10_000_000_000_000),
  category: z.string().trim().min(1, 'Kategori wajib dipilih.').max(50),
  walletId: z.number().int().positive('Dompet wajib dipilih.'),
  toWalletId: z.number().int().positive().nullable().optional(),
  goalId: z.number().int().positive().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid (YYYY-MM-DD).'),
  note: z.string().trim().max(240).optional(),
});

const goalSchema = z.object({
  name: z.string().trim().min(2, 'Nama target minimal 2 karakter.').max(80),
  targetAmount: z.number().finite().positive('Target nominal harus lebih dari 0.').max(10_000_000_000_000),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tenggat waktu tidak valid.'),
  walletId: z.number().int().positive().nullable().optional(),
  colorToken: z.enum(['sky', 'mint', 'teal', 'slate', 'amber', 'rose']).optional(),
});

const depositSchema = z.object({
  amount: z.number().finite().positive('Nominal setoran harus lebih dari 0.').max(10_000_000_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourceWalletId: z.number().int().positive().nullable().optional(),
  recordTransfer: z.boolean().optional(),
  note: z.string().trim().max(240).optional(),
});

const budgetUpsertSchema = z.object({
  category: z.string().trim().min(1).max(50),
  monthlyLimit: z.number().finite().min(0).max(10_000_000_000_000),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

const billSchema = z.object({
  name: z.string().trim().min(2).max(80),
  amount: z.number().finite().positive().max(10_000_000_000_000),
  dueDay: z.number().int().min(1).max(31),
  category: z.string().trim().min(1).max(50),
  walletId: z.number().int().positive().nullable().optional(),
});

const aiChatSchema = z.object({
  message: z.string().trim().min(2, 'Pesan terlalu pendek.').max(600, 'Pesan maksimal 600 karakter.'),
});

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

async function createSessionForUser(userId: number): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await db.insert(authSessions).values({ userId, tokenHash, expiresAt });
  return `st_${rawToken}`;
}

// ---------- AUTH ROUTES ----------
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.' });
    return;
  }

  const normalizedUsername = parsed.data.username.toLowerCase();
  const displayName = parsed.data.displayName?.trim() || parsed.data.username;

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, normalizedUsername))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ error: 'ID login sudah digunakan. Silakan pilih ID lain.' });
      return;
    }

    const passwordHash = hashPassword(parsed.data.password);
    const uid = `local:${crypto.randomUUID()}`;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        username: normalizedUsername,
        passwordHash,
        email: '',
        displayName,
      })
      .returning({
        id: users.id,
        uid: users.uid,
        username: users.username,
        email: users.email,
        displayName: users.displayName,
      });

    const user = inserted[0];
    await seedUserDemoData(user.id, false);
    const token = await createSessionForUser(user.id);

    res.status(201).json({
      token,
      user: { ...user, authProvider: 'password' as const },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Gagal membuat akun. Silakan coba lagi.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ID dan password wajib diisi.' });
    return;
  }

  const normalizedUsername = parsed.data.username.toLowerCase();

  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.username, normalizedUsername))
      .limit(1);

    const user = rows[0];
    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'ID login atau password salah.' });
      return;
    }

    await seedUserDemoData(user.id, false);
    const token = await createSessionForUser(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        username: user.username,
        email: user.email,
        displayName: user.displayName,
        authProvider: 'password' as const,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Gagal masuk. Silakan coba beberapa saat lagi.' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (req.sessionTokenHash) {
      await db.delete(authSessions).where(eq(authSessions.tokenHash, req.sessionTokenHash));
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Gagal keluar dari sesi.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await seedUserDemoData(req.appUser!.id, false);
    res.json({ user: req.appUser });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Gagal memuat profil pengguna.' });
  }
});

// ---------- DASHBOARD & SEED ----------
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const monthParam = typeof req.query['month'] === 'string' ? req.query['month'] : undefined;
    await seedUserDemoData(req.appUser!.id, false);
    const summary = await getDashboardSummary(req.appUser!.id, monthParam);
    res.json(summary);
  } catch (error) {
    console.error('Dashboard fetch error:', error);
    const message = error instanceof Error ? error.message : 'Gagal memuat ringkasan.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/seed/reset', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await seedUserDemoData(req.appUser!.id, true);
    const summary = await getDashboardSummary(req.appUser!.id);
    res.json(summary);
  } catch (error) {
    console.error('Seed reset error:', error);
    res.status(500).json({ error: 'Gagal mengatur ulang data contoh.' });
  }
});

// ---------- WALLETS CRUD ----------
app.post('/api/wallets', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = walletSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data dompet tidak valid.' });
    return;
  }

  try {
    const inserted = await db
      .insert(wallets)
      .values({
        userId: req.appUser!.id,
        name: parsed.data.name,
        type: parsed.data.type,
        initialBalance: Math.round(parsed.data.initialBalance),
        isLiability: parsed.data.isLiability ?? false,
        colorToken: parsed.data.colorToken ?? 'sky',
      })
      .returning();
    res.status(201).json({ wallet: inserted[0] });
  } catch (error) {
    console.error('Create wallet error:', error);
    res.status(500).json({ error: 'Gagal menambahkan dompet.' });
  }
});

app.put('/api/wallets/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const walletId = parseId(String(req.params['id'] ?? ''));
  if (!walletId) {
    res.status(400).json({ error: 'ID dompet tidak valid.' });
    return;
  }
  const parsed = walletSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data dompet tidak valid.' });
    return;
  }

  try {
    const updated = await db
      .update(wallets)
      .set({
        name: parsed.data.name,
        type: parsed.data.type,
        initialBalance: Math.round(parsed.data.initialBalance),
        isLiability: parsed.data.isLiability ?? false,
        colorToken: parsed.data.colorToken ?? 'sky',
      })
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, req.appUser!.id)))
      .returning();

    if (updated.length === 0) {
      res.status(404).json({ error: 'Dompet tidak ditemukan.' });
      return;
    }
    res.json({ wallet: updated[0] });
  } catch (error) {
    console.error('Update wallet error:', error);
    res.status(500).json({ error: 'Gagal memperbarui dompet.' });
  }
});

app.delete('/api/wallets/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const walletId = parseId(String(req.params['id'] ?? ''));
  if (!walletId) {
    res.status(400).json({ error: 'ID dompet tidak valid.' });
    return;
  }
  try {
    const deleted = await db
      .delete(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, req.appUser!.id)))
      .returning({ id: wallets.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Dompet tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete wallet error:', error);
    res.status(500).json({ error: 'Gagal menghapus dompet.' });
  }
});

// ---------- TRANSACTIONS CRUD ----------
app.post('/api/transactions', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = transactionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data transaksi tidak valid.' });
    return;
  }

  const userId = req.appUser!.id;
  const data = parsed.data;

  if (data.type === 'transfer') {
    if (!data.toWalletId) {
      res.status(400).json({ error: 'Dompet tujuan wajib dipilih untuk transfer.' });
      return;
    }
    if (data.toWalletId === data.walletId) {
      res.status(400).json({ error: 'Dompet asal dan tujuan tidak boleh sama.' });
      return;
    }
  }

  try {
    // Verify wallet ownership
    const [srcWallet] = await db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.id, data.walletId), eq(wallets.userId, userId)))
      .limit(1);

    if (!srcWallet) {
      res.status(404).json({ error: 'Dompet asal tidak ditemukan.' });
      return;
    }

    if (data.type === 'transfer' && data.toWalletId) {
      const [dstWallet] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, data.toWalletId), eq(wallets.userId, userId)))
        .limit(1);
      if (!dstWallet) {
        res.status(404).json({ error: 'Dompet tujuan tidak ditemukan.' });
        return;
      }
    }

    const inserted = await db
      .insert(transactions)
      .values({
        userId,
        type: data.type,
        amount: Math.round(data.amount),
        category: data.type === 'transfer' && !data.category ? 'Transfer' : data.category,
        walletId: data.walletId,
        toWalletId: data.type === 'transfer' ? (data.toWalletId ?? null) : null,
        goalId: data.goalId ?? null,
        date: data.date,
        note: data.note ?? '',
      })
      .returning();

    res.status(201).json({ transaction: inserted[0] });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(500).json({ error: 'Gagal menyimpan transaksi.' });
  }
});

app.put('/api/transactions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const txId = parseId(String(req.params['id'] ?? ''));
  if (!txId) {
    res.status(400).json({ error: 'ID transaksi tidak valid.' });
    return;
  }
  const parsed = transactionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data transaksi tidak valid.' });
    return;
  }

  const userId = req.appUser!.id;
  const data = parsed.data;

  if (data.type === 'transfer') {
    if (!data.toWalletId || data.toWalletId === data.walletId) {
      res.status(400).json({ error: 'Pilih dompet tujuan yang berbeda untuk transfer.' });
      return;
    }
  }

  try {
    const [srcWallet] = await db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.id, data.walletId), eq(wallets.userId, userId)))
      .limit(1);
    if (!srcWallet) {
      res.status(404).json({ error: 'Dompet asal tidak ditemukan.' });
      return;
    }

    if (data.type === 'transfer' && data.toWalletId) {
      const [dstWallet] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, data.toWalletId), eq(wallets.userId, userId)))
        .limit(1);
      if (!dstWallet) {
        res.status(404).json({ error: 'Dompet tujuan tidak ditemukan.' });
        return;
      }
    }

    const updated = await db
      .update(transactions)
      .set({
        type: data.type,
        amount: Math.round(data.amount),
        category: data.category,
        walletId: data.walletId,
        toWalletId: data.type === 'transfer' ? (data.toWalletId ?? null) : null,
        goalId: data.goalId ?? null,
        date: data.date,
        note: data.note ?? '',
      })
      .where(and(eq(transactions.id, txId), eq(transactions.userId, userId)))
      .returning();

    if (updated.length === 0) {
      res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      return;
    }
    res.json({ transaction: updated[0] });
  } catch (error) {
    console.error('Update transaction error:', error);
    res.status(500).json({ error: 'Gagal memperbarui transaksi.' });
  }
});

app.delete('/api/transactions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const txId = parseId(String(req.params['id'] ?? ''));
  if (!txId) {
    res.status(400).json({ error: 'ID transaksi tidak valid.' });
    return;
  }

  try {
    const deleted = await db
      .delete(transactions)
      .where(and(eq(transactions.id, txId), eq(transactions.userId, req.appUser!.id)))
      .returning({ id: transactions.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete transaction error:', error);
    res.status(500).json({ error: 'Gagal menghapus transaksi.' });
  }
});

// ---------- SAVINGS GOALS & DEPOSITS ----------
app.post('/api/goals', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data target tabungan tidak valid.' });
    return;
  }

  const userId = req.appUser!.id;
  try {
    if (parsed.data.walletId) {
      const [w] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, parsed.data.walletId), eq(wallets.userId, userId)))
        .limit(1);
      if (!w) {
        res.status(404).json({ error: 'Dompet penyimpanan tidak ditemukan.' });
        return;
      }
    }

    const inserted = await db
      .insert(savingsGoals)
      .values({
        userId,
        name: parsed.data.name,
        targetAmount: Math.round(parsed.data.targetAmount),
        deadline: parsed.data.deadline,
        walletId: parsed.data.walletId ?? null,
        colorToken: parsed.data.colorToken ?? 'mint',
      })
      .returning();

    res.status(201).json({ goal: inserted[0] });
  } catch (error) {
    console.error('Create goal error:', error);
    res.status(500).json({ error: 'Gagal membuat target tabungan.' });
  }
});

app.delete('/api/goals/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const goalId = parseId(String(req.params['id'] ?? ''));
  if (!goalId) {
    res.status(400).json({ error: 'ID target tidak valid.' });
    return;
  }

  try {
    const deleted = await db
      .delete(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, req.appUser!.id)))
      .returning({ id: savingsGoals.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete goal error:', error);
    res.status(500).json({ error: 'Gagal menghapus target tabungan.' });
  }
});

app.post('/api/goals/:id/deposits', requireAuth, async (req: AuthRequest, res: Response) => {
  const goalId = parseId(String(req.params['id'] ?? ''));
  if (!goalId) {
    res.status(400).json({ error: 'ID target tidak valid.' });
    return;
  }

  const parsed = depositSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data setoran tidak valid.' });
    return;
  }

  const userId = req.appUser!.id;
  const amount = Math.round(parsed.data.amount);

  try {
    const [goal] = await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)))
      .limit(1);

    if (!goal) {
      res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      let createdTxId: number | null = null;
      const shouldTransfer =
        Boolean(parsed.data.recordTransfer) &&
        Boolean(parsed.data.sourceWalletId) &&
        Boolean(goal.walletId) &&
        parsed.data.sourceWalletId !== goal.walletId;

      if (shouldTransfer && parsed.data.sourceWalletId && goal.walletId) {
        const [srcWallet] = await tx
          .select({ id: wallets.id })
          .from(wallets)
          .where(and(eq(wallets.id, parsed.data.sourceWalletId), eq(wallets.userId, userId)))
          .limit(1);

        if (srcWallet) {
          const [createdTx] = await tx
            .insert(transactions)
            .values({
              userId,
              type: 'transfer',
              amount,
              category: 'Tabungan',
              walletId: parsed.data.sourceWalletId,
              toWalletId: goal.walletId,
              goalId: goal.id,
              date: parsed.data.date,
              note: parsed.data.note?.trim() || `Setoran ${goal.name}`,
            })
            .returning({ id: transactions.id });
          createdTxId = createdTx.id;
        }
      }

      const [deposit] = await tx
        .insert(goalDeposits)
        .values({
          userId,
          goalId: goal.id,
          walletId: goal.walletId ?? parsed.data.sourceWalletId ?? null,
          transactionId: createdTxId,
          amount,
          date: parsed.data.date,
          note: parsed.data.note?.trim() || `Setoran ke ${goal.name}`,
        })
        .returning();

      return deposit;
    });

    res.status(201).json({ deposit: result });
  } catch (error) {
    console.error('Create goal deposit error:', error);
    res.status(500).json({ error: 'Gagal mencatat setoran tabungan.' });
  }
});

// ---------- BUDGETS ----------
app.put('/api/budgets', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = budgetUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data anggaran tidak valid.' });
    return;
  }

  const userId = req.appUser!.id;
  const monthKey = parsed.data.monthKey ?? currentMonthKey();

  try {
    const [upserted] = await db
      .insert(budgets)
      .values({
        userId,
        category: parsed.data.category,
        monthlyLimit: Math.round(parsed.data.monthlyLimit),
        monthKey,
      })
      .onConflictDoUpdate({
        target: [budgets.userId, budgets.category, budgets.monthKey],
        set: { monthlyLimit: Math.round(parsed.data.monthlyLimit) },
      })
      .returning();

    res.json({ budget: upserted });
  } catch (error) {
    console.error('Upsert budget error:', error);
    res.status(500).json({ error: 'Gagal menyimpan batas anggaran.' });
  }
});

// ---------- RECURRING BILLS ----------
app.post('/api/bills', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = billSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pengingat tagihan tidak valid.' });
    return;
  }
  try {
    const [inserted] = await db
      .insert(recurringBills)
      .values({
        userId: req.appUser!.id,
        name: parsed.data.name,
        amount: Math.round(parsed.data.amount),
        dueDay: parsed.data.dueDay,
        category: parsed.data.category,
        walletId: parsed.data.walletId ?? null,
      })
      .returning();
    res.status(201).json({ bill: inserted });
  } catch (error) {
    console.error('Create bill error:', error);
    res.status(500).json({ error: 'Gagal menambah pengingat tagihan.' });
  }
});

app.delete('/api/bills/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const billId = parseId(String(req.params['id'] ?? ''));
  if (!billId) {
    res.status(400).json({ error: 'ID tagihan tidak valid.' });
    return;
  }
  try {
    const deleted = await db
      .delete(recurringBills)
      .where(and(eq(recurringBills.id, billId), eq(recurringBills.userId, req.appUser!.id)))
      .returning({ id: recurringBills.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete bill error:', error);
    res.status(500).json({ error: 'Gagal menghapus pengingat tagihan.' });
  }
});

// ---------- AI FINANCIAL COACH (GEMINI SERVER-SIDE) ----------
const COACH_SYSTEM_INSTRUCTION = `Kamu adalah Penasihat Keuangan Pribadi untuk aplikasi SakuTenang.
Gaya bahasa: Bahasa Indonesia yang ramah, tenang, praktis, ringkas, dan tidak menggurui.
Aturan jawaban:
1. Gunakan angka nyata dari ringkasan keuangan pengguna (format Rupiah rapi seperti Rp 2.100.000).
2. Berikan 3–4 saran konkret yang bisa langsung dilakukan minggu ini (prioritaskan kategori yang melewati/mendekati anggaran, tagihan yang akan jatuh tempo, dan target tabungan yang perlu dikejar).
3. Jangan gunakan kode, markdown tabel rumit, atau simbol dekoratif berlebihan. Gunakan poin-poin singkat yang nyaman dibaca di ponsel.
4. Jangan meminta atau menyebutkan API key maupun detail teknis server.`;

app.get('/api/insights/history', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const messages = await getAiChatHistory(req.appUser!.id);
    res.json({ messages });
  } catch (error) {
    console.error('AI history fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat saran AI.' });
  }
});

app.delete('/api/insights/history', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(aiMessages).where(eq(aiMessages.userId, req.appUser!.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('AI history clear error:', error);
    res.status(500).json({ error: 'Gagal membersihkan riwayat saran.' });
  }
});

app.post('/api/insights/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.appUser!.id;
  try {
    const summary = await getDashboardSummary(userId);
    const snapshot = buildFinanceSnapshotText(summary);

    const prompt = `Analisis kebiasaan keuangan saya saat ini berdasarkan data berikut dan berikan ringkasan evaluasi singkat serta 3 langkah perbaikan paling berdampak bulan ini:\n\n${snapshot}`;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
    });

    const reply =
      interaction.output_text?.trim() ||
      'Belum ada saran yang dihasilkan. Silakan coba jalankan analisis ulang beberapa saat lagi.';

    await saveAiMessage(userId, 'user', 'Analisis kebiasaan keuangan saya bulan ini.');
    const assistantMsg = await saveAiMessage(userId, 'assistant', reply);

    res.json({ message: assistantMsg });
  } catch (error) {
    console.error('AI analyze error:', error);
    const rawMsg = error instanceof Error ? error.message : 'Unknown error';
    if (rawMsg.includes('API_KEY') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('401')) {
      res.status(502).json({
        error: 'Kunci layanan AI belum aktif. Pastikan GEMINI_API_KEY telah diatur di Settings > Secrets.',
      });
      return;
    }
    res.status(502).json({
      error: 'Layanan saran AI sedang tidak tersedia. Silakan coba lagi sebentar.',
    });
  }
});

app.post('/api/insights/chat', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = aiChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Pesan tidak valid.' });
    return;
  }

  const userId = req.appUser!.id;
  const userText = parsed.data.message;

  try {
    const [summary, history] = await Promise.all([
      getDashboardSummary(userId),
      getAiChatHistory(userId),
    ]);
    const snapshot = buildFinanceSnapshotText(summary);

    // Build stateless turn prompt with recent chat history + latest financial snapshot
    const recentTranscript = history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Pengguna' : 'Penasihat'}: ${m.content}`)
      .join('\n');

    const combinedInput = recentTranscript
      ? `Riwayat percakapan terakhir:\n${recentTranscript}\n\nPertanyaan baru pengguna:\n${userText}`
      : userText;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: `${COACH_SYSTEM_INSTRUCTION}\n\nData keuangan terbaru pengguna:\n${snapshot}`,
      input: combinedInput,
      store: false,
    });

    const reply =
      interaction.output_text?.trim() ||
      'Maaf, saya belum bisa merumuskan jawaban saat ini. Coba ulangi pertanyaan Anda.';

    const userMsg = await saveAiMessage(userId, 'user', userText);
    const assistantMsg = await saveAiMessage(userId, 'assistant', reply);

    res.json({ userMessage: userMsg, assistantMessage: assistantMsg });
  } catch (error) {
    console.error('AI chat error:', error);
    const rawMsg = error instanceof Error ? error.message : 'Unknown error';
    if (rawMsg.includes('API_KEY') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('401')) {
      res.status(502).json({
        error: 'Kunci layanan AI belum aktif. Pastikan GEMINI_API_KEY telah diatur di Settings > Secrets.',
      });
      return;
    }
    res.status(502).json({
      error: 'Gagal terhubung ke layanan saran AI. Silakan coba lagi.',
    });
  }
});

// Unknown API routes return JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SakuTenang server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
