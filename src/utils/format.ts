export function formatRupiah(amount: number, hidden = false): string {
  if (hidden) return 'Rp •••••••';
  const isNegative = amount < 0;
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toLocaleString('id-ID');
  return isNegative ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatRupiahShort(amount: number): string {
  const abs = Math.abs(amount);
  const prefix = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${prefix}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  if (abs >= 1_000_000) return `${prefix}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  if (abs >= 1_000) return `${prefix}Rp ${Math.round(abs / 1_000)}rb`;
  return `${prefix}Rp ${Math.round(abs)}`;
}

export function formatThousandInput(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export function parseThousandInput(formatted: string): number {
  const digits = formatted.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDateID(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[(m ?? 1) - 1] ?? ''} ${y}`;
}

export function monthsBetweenNow(deadlineStr: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineStr)) return 1;
  const now = new Date();
  const [y, m, d] = deadlineStr.split('-').map(Number);
  const target = new Date(y ?? now.getFullYear(), (m ?? 1) - 1, d ?? 1);
  const diffDays = (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays <= 0) return 0;
  return Math.max(1, Math.ceil(diffDays / 30.437));
}

export function formatMonthLabelID(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${months[(m ?? 1) - 1] ?? ''} ${y}`;
}
