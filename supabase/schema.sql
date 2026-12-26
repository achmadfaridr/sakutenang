-- SakuTenang — Skema Database PostgreSQL Siap Supabase
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.wallets (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'ewallet', 'investment')),
  initial_balance bigint not null default 0,
  is_liability boolean not null default false,
  color_token text not null default 'sky',
  created_at timestamptz not null default now()
);

create table if not exists public.savings_goals (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_amount bigint not null check (target_amount > 0),
  deadline date not null,
  wallet_id bigint references public.wallets(id) on delete set null,
  color_token text not null default 'mint',
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount bigint not null check (amount > 0),
  category text not null,
  wallet_id bigint not null references public.wallets(id) on delete cascade,
  to_wallet_id bigint references public.wallets(id) on delete set null,
  goal_id bigint references public.savings_goals(id) on delete set null,
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.goal_deposits (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id bigint not null references public.savings_goals(id) on delete cascade,
  wallet_id bigint references public.wallets(id) on delete set null,
  transaction_id bigint references public.transactions(id) on delete set null,
  amount bigint not null check (amount > 0),
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  monthly_limit bigint not null check (monthly_limit >= 0),
  month_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, category, month_key)
);

create table if not exists public.recurring_bills (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount bigint not null check (amount > 0),
  due_day integer not null check (due_day between 1 and 31),
  category text not null,
  wallet_id bigint references public.wallets(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Index untuk performa query cepat
create index if not exists idx_wallets_user on public.wallets(user_id);
create index if not exists idx_savings_goals_user on public.savings_goals(user_id);
create index if not exists idx_transactions_user_date on public.transactions(user_id, date desc);
create index if not exists idx_transactions_wallet on public.transactions(wallet_id);
create index if not exists idx_goal_deposits_user on public.goal_deposits(user_id);
create index if not exists idx_goal_deposits_goal on public.goal_deposits(goal_id, date desc);
create index if not exists idx_budgets_user_month on public.budgets(user_id, month_key);
create index if not exists idx_recurring_bills_user on public.recurring_bills(user_id);

-- Ekspos tabel ke Data API untuk pengguna yang sudah login (authenticated)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.profiles,
  public.wallets,
  public.savings_goals,
  public.transactions,
  public.goal_deposits,
  public.budgets,
  public.recurring_bills
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Aktifkan Row Level Security (RLS) pada semua tabel
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.transactions enable row level security;
alter table public.goal_deposits enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_bills enable row level security;

-- Kebijakan akses: hanya pengguna terautentikasi yang dapat membaca & mengubah datanya sendiri
drop policy if exists "Users manage own profile" on public.profiles;
drop policy if exists "Profiles select own" on public.profiles;
drop policy if exists "Profiles insert own" on public.profiles;
drop policy if exists "Profiles update own" on public.profiles;
drop policy if exists "Profiles delete own" on public.profiles;
create policy "Profiles select own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Profiles insert own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Profiles update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Profiles delete own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists "Users manage own wallets" on public.wallets;
drop policy if exists "Wallets select own" on public.wallets;
drop policy if exists "Wallets insert own" on public.wallets;
drop policy if exists "Wallets update own" on public.wallets;
drop policy if exists "Wallets delete own" on public.wallets;
create policy "Wallets select own" on public.wallets
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Wallets insert own" on public.wallets
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Wallets update own" on public.wallets
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Wallets delete own" on public.wallets
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own goals" on public.savings_goals;
drop policy if exists "Goals select own" on public.savings_goals;
drop policy if exists "Goals insert own" on public.savings_goals;
drop policy if exists "Goals update own" on public.savings_goals;
drop policy if exists "Goals delete own" on public.savings_goals;
create policy "Goals select own" on public.savings_goals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Goals insert own" on public.savings_goals
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Goals update own" on public.savings_goals
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Goals delete own" on public.savings_goals
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own transactions" on public.transactions;
drop policy if exists "Transactions select own" on public.transactions;
drop policy if exists "Transactions insert own" on public.transactions;
drop policy if exists "Transactions update own" on public.transactions;
drop policy if exists "Transactions delete own" on public.transactions;
create policy "Transactions select own" on public.transactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Transactions insert own" on public.transactions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Transactions update own" on public.transactions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Transactions delete own" on public.transactions
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own goal deposits" on public.goal_deposits;
drop policy if exists "Goal deposits select own" on public.goal_deposits;
drop policy if exists "Goal deposits insert own" on public.goal_deposits;
drop policy if exists "Goal deposits update own" on public.goal_deposits;
drop policy if exists "Goal deposits delete own" on public.goal_deposits;
create policy "Goal deposits select own" on public.goal_deposits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Goal deposits insert own" on public.goal_deposits
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Goal deposits update own" on public.goal_deposits
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Goal deposits delete own" on public.goal_deposits
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own budgets" on public.budgets;
drop policy if exists "Budgets select own" on public.budgets;
drop policy if exists "Budgets insert own" on public.budgets;
drop policy if exists "Budgets update own" on public.budgets;
drop policy if exists "Budgets delete own" on public.budgets;
create policy "Budgets select own" on public.budgets
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Budgets insert own" on public.budgets
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Budgets update own" on public.budgets
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Budgets delete own" on public.budgets
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own recurring bills" on public.recurring_bills;
drop policy if exists "Recurring bills select own" on public.recurring_bills;
drop policy if exists "Recurring bills insert own" on public.recurring_bills;
drop policy if exists "Recurring bills update own" on public.recurring_bills;
drop policy if exists "Recurring bills delete own" on public.recurring_bills;
create policy "Recurring bills select own" on public.recurring_bills
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Recurring bills insert own" on public.recurring_bills
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Recurring bills update own" on public.recurring_bills
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Recurring bills delete own" on public.recurring_bills
  for delete to authenticated using ((select auth.uid()) = user_id);
