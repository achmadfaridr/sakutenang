import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { apiFetch, setMemorySessionToken } from '../lib/api';
import { signInWithGoogle } from '../lib/firebase';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  supabaseLogin,
  supabaseLoginWithGoogle,
  supabaseRegister,
} from '../lib/supabaseService';
import type { UserProfile } from '../shared/types';

interface AuthViewProps {
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setError('ID Login wajib diisi.');
      return;
    }
    if (mode === 'register') {
      if (trimmedUser.length < 3) {
        setError('ID Login minimal 3 karakter.');
        return;
      }
      if (!/^[a-zA-Z0-9._-]+$/.test(trimmedUser)) {
        setError('ID Login hanya boleh berisi huruf, angka, titik, garis bawah, atau strip (tanpa spasi).');
        return;
      }
      if (password.length < 6) {
        setError('Password minimal 6 karakter.');
        return;
      }
    } else if (!password) {
      setError('Password wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        const sbUser =
          mode === 'login'
            ? await supabaseLogin(trimmedUser, password)
            : await supabaseRegister(trimmedUser, password, displayName.trim() || undefined);
        onAuthenticated(sbUser);
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { username: trimmedUser, password }
          : { username: trimmedUser, password, displayName: displayName.trim() || undefined };

      const res = await apiFetch<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(body),
      });
      setMemorySessionToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke akun.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError('');
    setGoogleLoading(true);
    try {
      if (isSupabaseConfigured) {
        await supabaseLoginWithGoogle();
        return;
      }
      setMemorySessionToken(null);
      await signInWithGoogle();
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full px-4 py-8 md:flex md:items-center md:justify-center lg:px-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-stretch overflow-hidden rounded-3xl border border-[#DCE8F0] bg-white shadow-sm lg:grid-cols-12">
        {/* Left Calm Sanctuary Showcase */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#E0F2FE] via-[#ECFEFF] to-[#DCFCE7] p-8 lg:col-span-6 lg:p-12">
          <div>
            <div className="flex items-center gap-3">
              <BrandMark className="h-9 w-9" />
              <span className="font-display text-xl font-bold tracking-tight text-[#0F172A]">
                SakuTenang
              </span>
            </div>

            <h1 className="font-display mt-8 max-w-md text-3xl font-bold leading-tight tracking-tight text-[#0F172A] [text-wrap:balance] lg:text-4xl">
              Atur arus kas & tabungan dengan lebih tenang.
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#334155]">
              Catat pemasukan, pengeluaran, dan transfer antar-dompet secara akurat. Pantau progres target tabungan serta dapatkan saran keuangan praktis berbasis AI langsung dari data Anda.
            </p>
          </div>

          {/* Clean inline geometric Bento preview */}
          <div className="mt-10 hidden space-y-3 sm:block">
            <div className="rounded-2xl border border-white/80 bg-white/75 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#475569]">Ringkasan Kekayaan Bersih</span>
                <span className="text-xs font-medium text-[#065F46]">Rasio Tabungan 61%</span>
              </div>
              <p className="font-num mt-1.5 text-2xl font-semibold text-[#0F172A]">Rp 41.240.000</p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E0F2FE]">
                <div className="h-full w-3/5 rounded-full bg-[#059669]" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/80 bg-white/70 p-3.5 backdrop-blur-sm">
                <span className="text-xs text-[#475569]">Dana Darurat</span>
                <p className="font-num mt-1 text-sm font-semibold text-[#065F46]">48% Tercapai</p>
              </div>
              <div className="rounded-2xl border border-white/80 bg-white/70 p-3.5 backdrop-blur-sm">
                <span className="text-xs text-[#475569]">Multi-Dompet</span>
                <p className="font-num mt-1 text-sm font-semibold text-[#075985]">4 Akun Aktif</p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-xs text-[#334155]">
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            <span>Data tersimpan aman di cloud & terpisah per akun</span>
          </div>
        </div>

        {/* Right Login / Register Form */}
        <div className="flex flex-col justify-center p-8 lg:col-span-6 lg:p-12">
          <div className="mx-auto w-full max-w-sm">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              {mode === 'login' ? 'Masuk ke Akun' : 'Buat Akun Baru'}
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              {mode === 'login'
                ? 'Gunakan ID Login dan password Anda untuk membuka data cloud.'
                : 'Daftar cepat dengan ID & password. Data contoh siap pakai akan langsung disiapkan.'}
            </p>

            {/* Segmented Mode Switcher */}
            <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-[#F1F5F9] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'login'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'register'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-display-name" className="block text-sm font-medium text-[#334155]">
                    Nama Panggilan
                  </label>
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Raka Pratama"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-username" className="block text-sm font-medium text-[#334155]">
                  ID Login
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="contoh: raka.fin"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-[#334155]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Masukkan password' : 'Minimal 6 karakter'}
                    className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-11 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-sm text-[#9F1239]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading
                  ? mode === 'login'
                    ? 'Sedang masuk...'
                    : 'Membuat akun & menyiapkan data...'
                  : mode === 'login'
                    ? 'Masuk'
                    : 'Buat Akun & Mulai'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E2E8F0]" />
              <span className="text-xs text-[#64748B]">atau</span>
              <div className="h-px flex-1 bg-[#E2E8F0]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading || googleLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              {googleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#0284C7]" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              <span>Lanjutkan dengan Google</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
