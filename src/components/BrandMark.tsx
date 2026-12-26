import React from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Car,
  CreditCard,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  ShoppingBag,
  Smartphone,
  Sparkles,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import type { ColorToken, WalletType } from '../shared/types';

export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="11" fill="#E0F2FE" />
      <path
        d="M8.5 22.5C8.5 16.9772 12.9772 12.5 18.5 12.5H27.5C27.5 18.0228 23.0228 22.5 17.5 22.5H8.5Z"
        fill="#059669"
        fillOpacity="0.88"
      />
      <path
        d="M11 25C11 20.5817 14.5817 17 19 17H26.5C26.5 21.4183 22.9183 25 18.5 25H11Z"
        fill="#0284C7"
        fillOpacity="0.92"
      />
      <circle cx="22.5" cy="14" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

export function getTokenPalette(token: ColorToken) {
  switch (token) {
    case 'mint':
      return { bg: 'bg-[#DCFCE7]', text: 'text-[#065F46]', bar: 'bg-[#059669]', hex: '#059669' };
    case 'teal':
      return { bg: 'bg-[#CCFBF1]', text: 'text-[#115E59]', bar: 'bg-[#0D9488]', hex: '#0D9488' };
    case 'slate':
      return { bg: 'bg-[#E2E8F0]', text: 'text-[#334155]', bar: 'bg-[#475569]', hex: '#475569' };
    case 'amber':
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#92400E]', bar: 'bg-[#D97706]', hex: '#D97706' };
    case 'rose':
      return { bg: 'bg-[#FFE4E6]', text: 'text-[#9F1239]', bar: 'bg-[#E11D48]', hex: '#E11D48' };
    case 'sky':
    default:
      return { bg: 'bg-[#E0F2FE]', text: 'text-[#075985]', bar: 'bg-[#0284C7]', hex: '#0284C7' };
  }
}

export function WalletIcon({ type, className = 'w-4 h-4' }: { type: WalletType; className?: string }) {
  switch (type) {
    case 'bank':
      return <Landmark className={className} />;
    case 'ewallet':
      return <Smartphone className={className} />;
    case 'investment':
      return <TrendingUp className={className} />;
    case 'cash':
    default:
      return <Wallet className={className} />;
  }
}

export function CategoryIcon({
  category,
  type,
  className = 'w-4 h-4',
}: {
  category: string;
  type?: 'income' | 'expense' | 'transfer';
  className?: string;
}) {
  if (type === 'transfer' || category === 'Transfer') return <ArrowLeftRight className={className} />;
  if (category === 'Tabungan') return <PiggyBank className={className} />;

  switch (category) {
    case 'Makan & Minum':
      return <Utensils className={className} />;
    case 'Transportasi':
      return <Car className={className} />;
    case 'Tagihan':
      return <Home className={className} />;
    case 'Belanja':
      return <ShoppingBag className={className} />;
    case 'Hiburan':
      return <Sparkles className={className} />;
    case 'Kesehatan':
      return <HeartPulse className={className} />;
    case 'Pendidikan':
      return <GraduationCap className={className} />;
    case 'Gaji':
      return <Briefcase className={className} />;
    case 'Freelance':
      return <Laptop className={className} />;
    case 'Bonus':
    case 'Hadiah':
      return <Gift className={className} />;
    case 'Investasi':
      return <TrendingUp className={className} />;
    default:
      return <CreditCard className={className} />;
  }
}
