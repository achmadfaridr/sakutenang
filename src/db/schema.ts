import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').unique(),
  passwordHash: text('password_hash'),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authSessions = pgTable('auth_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wallets = pgTable('wallets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'cash' | 'bank' | 'ewallet' | 'investment'
  initialBalance: bigint('initial_balance', { mode: 'number' }).notNull().default(0),
  isLiability: boolean('is_liability').notNull().default(false),
  colorToken: text('color_token').notNull().default('sky'), // 'sky' | 'mint' | 'teal' | 'slate' | 'amber' | 'rose'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savingsGoals = pgTable('savings_goals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  targetAmount: bigint('target_amount', { mode: 'number' }).notNull(),
  deadline: text('deadline').notNull(), // YYYY-MM-DD
  walletId: integer('wallet_id').references(() => wallets.id, { onDelete: 'set null' }),
  colorToken: text('color_token').notNull().default('mint'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'income' | 'expense' | 'transfer'
  amount: bigint('amount', { mode: 'number' }).notNull(),
  category: text('category').notNull(),
  walletId: integer('wallet_id')
    .references(() => wallets.id, { onDelete: 'cascade' })
    .notNull(),
  toWalletId: integer('to_wallet_id').references(() => wallets.id, { onDelete: 'set null' }),
  goalId: integer('goal_id').references(() => savingsGoals.id, { onDelete: 'set null' }),
  date: text('date').notNull(), // YYYY-MM-DD
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const goalDeposits = pgTable('goal_deposits', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  goalId: integer('goal_id')
    .references(() => savingsGoals.id, { onDelete: 'cascade' })
    .notNull(),
  walletId: integer('wallet_id').references(() => wallets.id, { onDelete: 'set null' }),
  transactionId: integer('transaction_id').references(() => transactions.id, { onDelete: 'set null' }),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const budgets = pgTable(
  'budgets',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    monthlyLimit: bigint('monthly_limit', { mode: 'number' }).notNull(),
    monthKey: text('month_key').notNull(), // YYYY-MM
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('budgets_user_category_month_idx').on(table.userId, table.category, table.monthKey),
  ],
);

export const recurringBills = pgTable('recurring_bills', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  dueDay: integer('due_day').notNull(), // 1..31
  category: text('category').notNull(),
  walletId: integer('wallet_id').references(() => wallets.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiMessages = pgTable('ai_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // 'user' | 'assistant'
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  wallets: many(wallets),
  transactions: many(transactions),
  savingsGoals: many(savingsGoals),
  budgets: many(budgets),
  recurringBills: many(recurringBills),
  goalDeposits: many(goalDeposits),
  aiMessages: many(aiMessages),
}));

export const walletsRelations = relations(wallets, ({ one }) => ({
  owner: one(users, { fields: [wallets.userId], references: [users.id] }),
}));

export const savingsGoalsRelations = relations(savingsGoals, ({ one, many }) => ({
  owner: one(users, { fields: [savingsGoals.userId], references: [users.id] }),
  wallet: one(wallets, { fields: [savingsGoals.walletId], references: [wallets.id] }),
  deposits: many(goalDeposits),
}));
