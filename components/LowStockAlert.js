'use client';

import Link from 'next/link';
import Icon from './Icons.js';
import { lowText } from '@/lib/catalog.js';

// Peringatan untuk admin: tekan untuk langsung ke daftar "Perlu dipesan".
export default function LowStockAlert({ low }) {
  const total = low ? low.habis + low.menipis : 0;
  if (!total) return null;
  return (
    <Link href="/supplier" className={'low-alert' + (low.habis ? ' out' : '')}>
      <Icon name="truck" size={22} />
      <span className="low-alert-text"><strong>{total} barang perlu dipesan</strong><small>{lowText(low)}</small></span>
      <b>Pesan →</b>
    </Link>
  );
}
