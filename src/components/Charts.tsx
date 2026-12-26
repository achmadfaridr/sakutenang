import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';
import { formatRupiah, formatRupiahShort } from '../utils/format';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  Legend,
);

interface CashflowPoint {
  label: string;
  income: number;
  expense: number;
}

export function CashflowChart({
  data,
  mode,
  hidden,
}: {
  data: CashflowPoint[];
  mode: '6m' | '30d';
  hidden: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar' | 'line'> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const labels = data.map((d) => d.label);
    const incomeData = data.map((d) => d.income);
    const expenseData = data.map((d) => d.expense);

    const config: ChartConfiguration<'bar' | 'line'> =
      mode === '6m'
        ? {
            type: 'bar',
            data: {
              labels,
              datasets: [
                {
                  label: 'Pemasukan',
                  data: incomeData,
                  backgroundColor: 'rgba(16, 185, 129, 0.82)',
                  hoverBackgroundColor: '#059669',
                  borderRadius: 8,
                  borderSkipped: false,
                  maxBarThickness: 28,
                },
                {
                  label: 'Pengeluaran',
                  data: expenseData,
                  backgroundColor: 'rgba(244, 63, 94, 0.72)',
                  hoverBackgroundColor: '#E11D48',
                  borderRadius: 8,
                  borderSkipped: false,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: '#0F172A',
                  titleColor: '#F8FAFC',
                  bodyColor: '#E2E8F0',
                  padding: 12,
                  cornerRadius: 10,
                  callbacks: {
                    label: (ctx) => `${ctx.dataset.label}: ${formatRupiah(Number(ctx.parsed.y ?? 0), hidden)}`,
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { color: '#64748B', font: { family: 'DM Sans', size: 12 } },
                },
                y: {
                  beginAtZero: true,
                  border: { display: false },
                  grid: { color: 'rgba(148, 163, 184, 0.16)' },
                  ticks: {
                    color: '#64748B',
                    font: { family: 'JetBrains Mono', size: 11 },
                    callback: (value) => (hidden ? '•••' : formatRupiahShort(Number(value))),
                  },
                },
              },
            },
          }
        : {
            type: 'line',
            data: {
              labels,
              datasets: [
                {
                  label: 'Pemasukan',
                  data: incomeData,
                  borderColor: '#059669',
                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                  borderWidth: 2,
                  tension: 0.35,
                  fill: true,
                  pointRadius: 2,
                  pointHoverRadius: 5,
                },
                {
                  label: 'Pengeluaran',
                  data: expenseData,
                  borderColor: '#E11D48',
                  backgroundColor: 'rgba(244, 63, 94, 0.08)',
                  borderWidth: 2,
                  tension: 0.35,
                  fill: true,
                  pointRadius: 2,
                  pointHoverRadius: 5,
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: '#0F172A',
                  titleColor: '#F8FAFC',
                  bodyColor: '#E2E8F0',
                  padding: 12,
                  cornerRadius: 10,
                  callbacks: {
                    label: (ctx) => `${ctx.dataset.label}: ${formatRupiah(Number(ctx.parsed.y ?? 0), hidden)}`,
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: {
                    color: '#64748B',
                    maxTicksLimit: 8,
                    font: { family: 'DM Sans', size: 11 },
                  },
                },
                y: {
                  beginAtZero: true,
                  border: { display: false },
                  grid: { color: 'rgba(148, 163, 184, 0.16)' },
                  ticks: {
                    color: '#64748B',
                    font: { family: 'JetBrains Mono', size: 11 },
                    callback: (value) => (hidden ? '•••' : formatRupiahShort(Number(value))),
                  },
                },
              },
            },
          };

    chartRef.current = new Chart(canvas, config);

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [data, mode, hidden]);

  return (
    <div className="relative h-60 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}

const DONUT_COLORS = ['#0284C7', '#10B981', '#F59E0B', '#F43F5E'];

export function ExpenseDonutChart({
  categories,
  hidden,
}: {
  categories: Array<{ category: string; amount: number; percentage: number }>;
  hidden: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'doughnut'> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    if (categories.length === 0) return;

    chartRef.current = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: categories.map((c) => c.category),
        datasets: [
          {
            data: categories.map((c) => c.amount),
            backgroundColor: DONUT_COLORS.slice(0, categories.length),
            borderWidth: 2,
            borderColor: '#FFFFFF',
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0F172A',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const item = categories[ctx.dataIndex];
                if (!item) return '';
                return `${item.category}: ${formatRupiah(item.amount, hidden)} (${item.percentage}%)`;
              },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [categories, hidden]);

  if (categories.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl bg-[#F8FAFC] text-sm text-[#64748B]">
        Belum ada pengeluaran bulan ini
      </div>
    );
  }

  return (
    <div className="relative mx-auto h-44 w-44">
      <canvas ref={canvasRef} />
    </div>
  );
}

export { DONUT_COLORS };
