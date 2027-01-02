'use client';

import { useEffect, useRef } from 'react';

// Pembungkus modal: role dialog, fokus awal, focus trap, Escape, dan klik overlay untuk menutup.
// guard=false: tutup tanpa bertanya (isiannya disimpan oleh pemanggil).
export default function Modal({ onClose, label, wide = false, guard = true, as: Tag = 'div', onSubmit, boxClassName = '', children }) {
  const ref = useRef(null);
  const dirty = useRef(false);
  const closeRef = useRef(onClose);
  // Ketuk di luar / Escape: kalau sudah ada isian, tanya dulu.
  closeRef.current = () => {
    if (guard && dirty.current && !window.confirm('Isian belum disimpan. Tutup tanpa menyimpan?')) return;
    onClose?.();
  };

  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    const focusables = () => [...el.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])')]
      .filter((x) => x.offsetParent !== null);
    const first = focusables()[0];
    try { (first || el).focus(); } catch {}

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const firstEl = f[0];
        const lastEl = f[f.length - 1];
        if (!el.contains(document.activeElement)) { e.preventDefault(); firstEl.focus(); }
        else if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      try { prev?.focus?.(); } catch {}
    };
  }, []);

  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) closeRef.current?.(); }}>
      <Tag
        className={'box' + (wide ? ' wide' : '') + (boxClassName ? ' ' + boxClassName : '')}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onSubmit={onSubmit}
        onChange={() => { dirty.current = true; }}
      >
        {children}
      </Tag>
    </div>
  );
}
