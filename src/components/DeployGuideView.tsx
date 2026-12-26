import React, { useState } from 'react';
import { Check, Copy, Database, GitBranch, Globe } from 'lucide-react';

const GIT_COMMANDS = `git init
git add .
git commit -m "feat: SakuTenang personal finance tracker"
git branch -M main
git remote add origin https://github.com/USERNAME_ANDA/sakutenang.git
git push -u origin main`;

const ENV_TEMPLATE = `VITE_SUPABASE_URL="https://PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
GEMINI_API_KEY="YOUR_SERVER_GEMINI_API_KEY"`;

const SUPABASE_SNIPPET = `-- File lengkap tersedia di supabase/schema.sql
-- Jalankan di Supabase Dashboard -> SQL Editor -> New Query
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.savings_goals enable row level security;
alter table public.budgets enable row level security;`;

function CopyBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE8F0] bg-[#F8FAFC]">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2">
        <span className="text-xs font-medium text-[#475569]">{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#075985] hover:bg-[#E0F2FE]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Disalin' : 'Salin'}</span>
        </button>
      </div>
      <pre className="font-num overflow-x-auto p-4 text-xs leading-relaxed text-[#0F172A]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function DeployGuideView() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Panduan Ekspor & Deploy</h1>
        <p className="text-sm text-[#64748B]">
          Proyek SakuTenang sudah disiapkan dengan konfigurasi <code className="font-num text-[#075985]">vercel.json</code>,{' '}
          <code className="font-num text-[#075985]">supabase/schema.sql</code>, dan{' '}
          <code className="font-num text-[#075985]">.env.example</code>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Step 1: GitHub */}
        <section className="bento-card flex flex-col justify-between p-6">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#075985]">
              <GitBranch className="h-5 w-5" />
            </span>
            <h2 className="font-display mt-4 text-lg font-bold text-[#0F172A]">1. Impor ke GitHub</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
              Buat repositori baru di GitHub, lalu unggah kode proyek dari komputer lokal Anda. File sensitif otomatis diabaikan oleh <code className="font-num text-xs">.gitignore</code>.
            </p>
          </div>
          <div className="mt-5">
            <CopyBlock label="Perintah Git" code={GIT_COMMANDS} />
          </div>
        </section>

        {/* Step 2: Supabase */}
        <section className="bento-card flex flex-col justify-between p-6">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#065F46]">
              <Database className="h-5 w-5" />
            </span>
            <h2 className="font-display mt-4 text-lg font-bold text-[#0F172A]">2. Hubungkan ke Supabase</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-[#475569]">
              <li>Buat proyek baru di Dashboard Supabase.</li>
              <li>Buka <strong>SQL Editor → New Query</strong>, tempel <code className="font-num text-xs">supabase/schema.sql</code>, lalu klik <strong>Run</strong>.</li>
              <li>Buka <strong>Authentication → Providers → Email</strong> lalu matikan <strong>Confirm email</strong> agar login ID & Password langsung aktif.</li>
              <li>Salin <strong>Project URL</strong> & <strong>anon key</strong> dari <strong>Project Settings → API</strong>.</li>
            </ol>
          </div>
          <div className="mt-5">
            <CopyBlock label="Cuplikan Kebijakan RLS" code={SUPABASE_SNIPPET} />
          </div>
        </section>

        {/* Step 3: Vercel */}
        <section className="bento-card flex flex-col justify-between p-6">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#115E59]">
              <Globe className="h-5 w-5" />
            </span>
            <h2 className="font-display mt-4 text-lg font-bold text-[#0F172A]">3. Deploy ke Vercel</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-[#475569]">
              <li>Masuk ke Vercel → klik <strong>Add New Project</strong>.</li>
              <li>Pilih repositori GitHub <strong>sakutenang</strong>.</li>
              <li>Build command (<code className="font-num text-xs">npm run build</code>) terdeteksi otomatis dari <code className="font-num text-xs">vercel.json</code>.</li>
              <li>Tambahkan Environment Variables di bawah lalu klik <strong>Deploy</strong>.</li>
            </ol>
          </div>
          <div className="mt-5">
            <CopyBlock label="Environment Variables" code={ENV_TEMPLATE} />
          </div>
        </section>
      </div>
    </div>
  );
}
