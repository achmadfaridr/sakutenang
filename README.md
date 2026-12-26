# SakuTenang — Personal Finance, Savings & Cashflow Tracker

Aplikasi pencatatan, tabungan, anggaran, dan alur keuangan pribadi bergaya **Bento Grid** dengan tema **Pastel Sky & Mint** yang tenang dan responsif. Dibangun dengan **React + Vite + TypeScript + Tailwind CSS v4 + Chart.js + Express + PostgreSQL (Drizzle ORM)** serta fitur **Saran Keuangan AI**.

## Fitur Utama

- **Login Cloud Aman:** Mendukung masuk & daftar menggunakan **ID Login & Password** (terenkripsi `scrypt` di server) maupun **Google Sign-In (Firebase Auth)**.
- **Dashboard Bento Grid 12 Kolom:** Kekayaan Bersih dengan tombol privasi mata, Rincian Multi-Dompet, Grafik Arus Kas (6 bulan & 30 hari), Donat 4 Kategori Belanja Terbesar, Progress Target Tabungan, serta Transaksi Terbaru & Pengingat Tagihan 7 hari.
- **Transaksi Lengkap:** Input cepat (Pemasukan, Pengeluaran, Transfer Antar-Dompet) dengan format ribuan Rupiah otomatis, filter & pencarian, edit/hapus dengan kalkulasi ulang saldo instan, serta ekspor ke **CSV**.
- **Tabungan & Goals:** Kalkulator setoran bulanan otomatis (*"Butuh menabung Rp X / bulan"*), tombol **+ Setor** (bisa sekaligus mencatat transfer antar-dompet), dan riwayat setoran per target.
- **Anggaran (Budgeting):** Batas anggaran bulanan per kategori dengan indikator warna berlapis (Aman <75%, Mendekati Limit 75%–99%, Melebihi Anggaran ≥100%).
- **Dompet & Laporan:** Kelola akun (Tunai, Bank, E-Wallet, Investasi/Deposito, opsional Liabilitas/Utang), jadwal tagihan rutin, ringkasan Arus Kas Bersih (*Net Cashflow*), dan Rasio Tabungan (*Savings Rate %*).
- **Saran Keuangan AI Interaktif:** Analisis kebiasaan belanja dan tanya jawab lanjutan berdasarkan data aktual pengguna melalui endpoint server-side.

---

## Panduan Impor ke GitHub, Vercel & Supabase

### 1. Impor Proyek ke GitHub

1. Unduh/ekspor proyek ini ke komputer lokal Anda.
2. Inisialisasi repositori Git dan unggah ke GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: SakuTenang personal finance tracker"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/sakutenang.git
   git push -u origin main
   ```
   *(File `.env` dan kredensial rahasia sudah otomatis dikecualikan melalui `.gitignore`.)*

### 2. Siapkan Database & Auth di Supabase

1. Buat proyek baru di [Supabase](https://supabase.com/dashboard).
2. Buka menu **SQL Editor → New Query**.
3. Salin seluruh isi file `supabase/schema.sql`, lalu tekan **Run** untuk membuat tabel, indeks, dan kebijakan **Row Level Security (RLS)**.
4. Buka **Authentication → Providers → Email**, lalu matikan **Confirm email** agar pengguna baru bisa langsung masuk menggunakan ID Login & Password tanpa verifikasi inbox.
5. Masuk ke **Project Settings → API** dan salin:
   - `Project URL` (`VITE_SUPABASE_URL`)
   - `anon public key` (`VITE_SUPABASE_ANON_KEY`)
6. *(Otomatis)* Saat `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` diisi di Vercel, aplikasi otomatis terhubung langsung ke Supabase Auth & PostgreSQL tanpa perlu menjalankan server Express tambahan.

### 3. Deploy ke Vercel

1. Masuk ke [Vercel](https://vercel.com) → klik **Add New Project**.
2. Pilih repositori GitHub `sakutenang` yang baru Anda unggah.
3. Pengaturan build sudah terdeteksi otomatis lewat `vercel.json`:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Tambahkan **Environment Variables** berikut pada pengaturan proyek Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` *(opsional bila menggunakan endpoint AI server-side)*
5. Klik **Deploy**. Aplikasi akan langsung aktif di URL Vercel Anda dengan SSL otomatis.
