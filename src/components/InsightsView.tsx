import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type { AiMessageRecord, DashboardSummary } from '../shared/types';
import { formatRupiah } from '../utils/format';

interface InsightsViewProps {
  summary: DashboardSummary;
  hideBalances: boolean;
}

const QUICK_PROMPTS = [
  'Pengeluaran kategori mana yang paling perlu dikurangi bulan ini?',
  'Berapa nominal ideal yang harus saya sisihkan ke Dana Darurat minggu ini?',
  'Bantu buatkan strategi sederhana agar rasio tabungan naik bulan depan.',
];

export function InsightsView({ summary, hideBalances }: InsightsViewProps) {
  const [messages, setMessages] = useState<AiMessageRecord[]>([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) {
      setLoadingHistory(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await apiFetch<{ messages: AiMessageRecord[] }>('/api/insights/history');
        if (active) setMessages(res.messages);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat riwayat saran.');
      } finally {
        if (active) setLoadingHistory(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, analyzing]);

  async function handleAnalyze() {
    setError('');
    setAnalyzing(true);
    try {
      const res = await apiFetch<{ message: AiMessageRecord }>('/api/insights/analyze', {
        method: 'POST',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: 'user',
          content: 'Analisis kebiasaan keuangan saya bulan ini.',
          createdAt: new Date().toISOString(),
        },
        res.message,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan analisis AI.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSend(text: string) {
    const clean = text.trim();
    if (!clean || sending || analyzing) return;
    setError('');
    setInput('');
    setSending(true);
    try {
      const res = await apiFetch<{ userMessage: AiMessageRecord; assistantMessage: AiMessageRecord }>(
        '/api/insights/chat',
        {
          method: 'POST',
          body: JSON.stringify({ message: clean }),
        },
      );
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pertanyaan.');
      setInput(clean);
    } finally {
      setSending(false);
    }
  }

  async function handleClear() {
    setError('');
    try {
      await apiFetch('/api/insights/history', { method: 'DELETE' });
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membersihkan riwayat.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Saran Keuangan AI</h1>
          <p className="text-sm text-[#64748B]">
            Analisis otomatis berdasarkan arus kas, anggaran, tagihan, dan target tabungan aktual Anda.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Bersihkan
            </button>
          )}
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing || sending}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0284C7] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Analisis Kebiasaan Saya
          </button>
        </div>
      </div>

      {/* Snapshot Context Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="bento-card px-4 py-3.5">
          <p className="text-xs text-[#64748B]">Arus Kas Bersih</p>
          <p className="font-num mt-1 text-sm font-semibold text-[#059669]">
            {formatRupiah(summary.netCashflow, hideBalances)}
          </p>
        </div>
        <div className="bento-card px-4 py-3.5">
          <p className="text-xs text-[#64748B]">Rasio Tabungan</p>
          <p className="font-num mt-1 text-sm font-semibold text-[#0284C7]">{summary.savingsRate}%</p>
        </div>
        <div className="bento-card px-4 py-3.5">
          <p className="text-xs text-[#64748B]">Belanja Terbesar</p>
          <p className="mt-1 truncate text-sm font-semibold text-[#0F172A]">
            {summary.topExpenseCategories[0]?.category ?? 'Belum ada'}
          </p>
        </div>
        <div className="bento-card px-4 py-3.5">
          <p className="text-xs text-[#64748B]">Tagihan Dekat (7 Hari)</p>
          <p className="font-num mt-1 text-sm font-semibold text-[#D97706]">
            {summary.bills.filter((b) => b.daysUntilDue <= 7).length} tagihan
          </p>
        </div>
      </div>

      {/* Chat Workspace */}
      <section className="bento-card flex min-h-[420px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loadingHistory ? (
            <div className="flex items-center justify-center py-14 text-sm text-[#64748B]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0284C7]" />
              Memuat riwayat diskusi...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="font-display mt-4 text-base font-bold text-[#0F172A]">
                Siap membantu merapikan kebiasaan finansial Anda
              </h2>
              <p className="mt-1 max-w-md text-sm text-[#64748B]">
                Tekan tombol <strong>Analisis Kebiasaan Saya</strong> di atas atau pilih pertanyaan cepat di bawah.
              </p>
              <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="rounded-xl border border-[#DCE8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#334155] transition-colors hover:border-[#7DD3FC] hover:bg-[#F0F9FF] hover:text-[#075985]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-[#F1F5F9] text-[#0F172A]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}

          {(sending || analyzing) && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl bg-[#F1F5F9] px-4 py-3 text-sm text-[#475569]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0284C7]" />
                Menyusun analisis berdasarkan data keuangan Anda...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="mx-5 mb-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-sm text-[#9F1239]">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/80 p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanyakan seputar anggaran, tabungan, atau penghematan..."
            className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#BAE6FD]"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending || analyzing}
            aria-label="Kirim pertanyaan"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#0284C7] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
