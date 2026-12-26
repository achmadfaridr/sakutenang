export type WalletType = 'cash' | 'bank' | 'ewallet' | 'investment';
export type TransactionType = 'income' | 'expense' | 'transfer';
export type ColorToken = 'sky' | 'mint' | 'teal' | 'slate' | 'amber' | 'rose';
export type NavTab = 'dashboard' | 'transactions' | 'goals' | 'budgets' | 'reports' | 'insights' | 'deploy';

export interface UserProfile {
  id: number;
  uid: string;
  username: string | null;
  email: string;
  displayName: string;
  authProvider: 'password' | 'google';
}

export interface WalletRecord {
  id: number;
  name: string;
  type: WalletType;
  initialBalance: number;
  currentBalance: number;
  isLiability: boolean;
  colorToken: ColorToken;
}

export interface TransactionRecord {
  id: number;
  type: TransactionType;
  amount: number;
  category: string;
  walletId: number;
  toWalletId: number | null;
  goalId: number | null;
  date: string;
  note: string;
  walletName?: string;
  toWalletName?: string | null;
}

export interface GoalDepositRecord {
  id: number;
  goalId: number;
  walletId: number | null;
  transactionId: number | null;
  amount: number;
  date: string;
  note: string;
  walletName?: string;
}

export interface SavingsGoalRecord {
  id: number;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  walletId: number | null;
  walletName?: string;
  colorToken: ColorToken;
  deposits: GoalDepositRecord[];
}

export interface BudgetRecord {
  id: number;
  category: string;
  monthlyLimit: number;
  monthKey: string;
  spent: number;
}

export interface RecurringBillRecord {
  id: number;
  name: string;
  amount: number;
  dueDay: number;
  category: string;
  walletId: number | null;
  walletName?: string;
  daysUntilDue: number;
  nextDueDate: string;
}

export interface AiMessageRecord {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface DashboardSummary {
  monthKey: string;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  monthlyIncome: number;
  monthlyExpense: number;
  netCashflow: number;
  savingsRate: number;
  wallets: WalletRecord[];
  transactions: TransactionRecord[];
  goals: SavingsGoalRecord[];
  budgets: BudgetRecord[];
  bills: RecurringBillRecord[];
  cashflow6Months: Array<{ label: string; monthKey: string; income: number; expense: number }>;
  cashflow30Days: Array<{ label: string; date: string; income: number; expense: number }>;
  topExpenseCategories: Array<{ category: string; amount: number; percentage: number }>;
}

export const EXPENSE_CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Tagihan',
  'Belanja',
  'Hiburan',
  'Kesehatan',
  'Pendidikan',
  'Lainnya',
] as const;

export const BUDGET_CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Tagihan',
  'Belanja',
  'Hiburan',
] as const;

export const INCOME_CATEGORIES = [
  'Gaji',
  'Freelance',
  'Bonus',
  'Investasi',
  'Hadiah',
  'Lainnya',
] as const;

export const WALLET_TYPES: Array<{ value: WalletType; label: string }> = [
  { value: 'cash', label: 'Tunai' },
  { value: 'bank', label: 'Bank' },
  { value: 'ewallet', label: 'E-Wallet' },
  { value: 'investment', label: 'Investasi / Deposito' },
];

export const COLOR_OPTIONS: Array<{ value: ColorToken; label: string; swatch: string }> = [
  { value: 'sky', label: 'Pastel Sky', swatch: '#0284C7' },
  { value: 'mint', label: 'Soft Mint', swatch: '#059669' },
  { value: 'teal', label: 'Calm Teal', swatch: '#0D9488' },
  { value: 'slate', label: 'Cool Slate', swatch: '#475569' },
  { value: 'amber', label: 'Warm Amber', swatch: '#D97706' },
  { value: 'rose', label: 'Soft Rose', swatch: '#E11D48' },
];
