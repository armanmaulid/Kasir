'use client';

// Keranjang kasir: isi, uang diterima, dan pengiriman transaksi.
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/client/api.js';
import { readCart, writeCart, newRequestId } from '@/client/cart-store.js';
import { useStable } from '@/client/hooks.js';
import { round2, unsold } from '@/lib/catalog.js';
import { fmtQty } from '@/lib/format.js';

const keyOfItem = (it) => (it.type === 'bundle' ? 'b:' : 'p:') + it.id;

export default function useCart({ userId, byKey, notify, sync, onSold }) {
  const [saved] = useState(() => readCart(userId));
  const [cart, setCart] = useState(saved.cart || {}); // 'p:ID' / 'b:ID' -> qty
  const [paid, setPaid] = useState(saved.paid || '');
  const [payment, setPayment] = useState(saved.payment || 'tunai');
  const [txn, setTxn] = useState(saved.txn || null); // { id, pending }: satu keranjang = satu transaksi
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => { writeCart(userId, { cart, paid, payment, txn }); }, [userId, cart, paid, payment, txn]);
  useEffect(() => { if (txn && !Object.keys(cart).length) setTxn(null); }, [cart, txn]);

  const lines = useMemo(() => Object.entries(cart).flatMap(([key, qty]) => (byKey[key] ? [{ ...byKey[key], qty }] : [])), [cart, byKey]);
  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const paidNum = payment === 'transfer' || paid === '' ? NaN : Number(paid);

  const remove = useStable((key) => {
    const next = { ...cart };
    delete next[key];
    setCart(next);
  });

  const add = useStable((item) => {
    const now = cart[item.key] || 0;
    const next = now ? round2(now + item.step) : 1;
    if (next > item.max) return notify(`Stok ${item.name} tinggal ${fmtQty(item.max)} ${item.unit}.`);
    setCart({ ...cart, [item.key]: next });
  });

  // Tombol +/- : paket per 1, barang timbang per 0,5.
  const step = useStable((key, dir) => {
    const item = byKey[key];
    if (!item) return;
    if (dir > 0) return add(item);
    const next = round2((cart[key] || 0) - item.step);
    if (next > 0) setCart({ ...cart, [key]: next });
    else remove(key);
  });

  function setQty(line, value) {
    let qty = parseFloat(value);
    if (!Number.isFinite(qty) || qty < 0) qty = 0;
    if (line.type === 'bundle') qty = Math.floor(qty);
    if (qty > line.max) { notify(`Stok ${line.name} tinggal ${fmtQty(line.max)} ${line.unit}.`); qty = line.max; }
    setCart({ ...cart, [line.key]: qty });
  }

  function clear() {
    setCart({});
    setPaid('');
  }

  const checkout = useStable(async () => {
    const items = lines.filter((l) => l.qty > 0).map((l) => ({ type: l.type, id: l.id, qty: l.qty }));
    if (!items.length) return notify('Keranjang masih kosong.');
    if (paidNum < total) return notify('Uang diterima kurang dari total.');
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const id = txn?.id || newRequestId();
    // Disimpan sebelum dikirim, supaya reload di tengah proses tetap memakai nomor yang sama.
    // Hanya nomornya yang diubah: jawaban bisa datang setelah keranjang diisi lagi di halaman lain.
    const remember = (next) => {
      setTxn(next);
      const stored = readCart(userId);
      if (stored.cart) writeCart(userId, { ...stored, txn: next });
    };
    remember({ id, pending: true });
    try {
      const r = await api('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({ items, payment, paid: Number.isNaN(paidNum) ? null : paidNum, requestId: id })
      });
      if (!r.sale) throw Object.assign(new Error('Jawaban server tidak lengkap.'), { unknown: true });
      onSold(r);
      const left = r.repeated ? unsold(cart, r.sold, keyOfItem) : {};
      setCart(left);
      setTxn(null);
      setPaid('');
      setPayment('tunai');
      if (r.repeated) {
        notify(Object.keys(left).length
          ? 'Transaksi sebelumnya sudah tersimpan. Barang tambahan masih di keranjang.'
          : 'Transaksi ini sudah tersimpan, tidak dicatat dua kali.', 'success');
      }
    } catch (err) {
      if (err.code === 'VOIDED') remember(null);
      else if (!err.unknown) remember({ id, pending: false }); // ditolak server, jadi pasti tidak tersimpan
      if (!err.authRequired) notify(err.message);
    }
    await sync();
    inFlight.current = false;
    setBusy(false);
  });

  return { cart, lines, total, paid, setPaid, paidNum, payment, setPayment, txn, busy, add, step, setQty, remove, clear, checkout };
}
