'use client';

// Garis di tepi panel: geser untuk mengubah lebar, klik dua kali atau Enter untuk ukuran awal,
// tombol panah kiri/kanan dari keyboard.
import { useEffect, useRef, useState } from 'react';
import { PANELS, fitSize, applySize, saveSize } from '@/client/panel-size.js';

const STEP = 16;

export default function ResizeHandle({ panel }) {
  const { label, min, max, mini, grow } = PANELS[panel];
  const ref = useRef(null);
  const drag = useRef(null);
  const [width, setWidth] = useState(undefined);

  const measure = () => Math.round(document.querySelector(`[data-panel="${panel}"]`)?.getBoundingClientRect().width || 0);
  useEffect(() => { setWidth(measure()); }, []);

  function set(next) {
    applySize(panel, next);
    saveSize(panel, next);
    setWidth(measure());
  }

  function onPointerDown(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, from: measure(), to: null };
    document.documentElement.classList.add('resizing');
  }

  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    const next = fitSize(panel, d.from + grow * (e.clientX - d.x));
    if (next === d.to) return;
    d.to = next;
    applySize(panel, next);
  }

  function onPointerEnd() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    document.documentElement.classList.remove('resizing');
    if (d.to !== null) set(d.to);
  }

  function onKeyDown(e) {
    const now = measure();
    let next;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const by = grow * (e.key === 'ArrowRight' ? STEP : -STEP);
      if (mini && now <= mini) next = by > 0 ? min : mini;
      else if (mini && now <= min && by < 0) next = mini;
      else next = fitSize(panel, now + by);
    } else if (e.key === 'Home') next = mini || min;
    else if (e.key === 'End') next = max;
    else if (e.key === 'Enter') next = null;
    else return;
    e.preventDefault();
    set(next);
  }

  return (
    <div ref={ref} className={`resizer resizer-${panel}`} role="separator" aria-orientation="vertical" aria-label={label}
      aria-valuenow={width} aria-valuemin={mini || min} aria-valuemax={max} tabIndex={0}
      title={`${label}: geser. Klik dua kali untuk ukuran awal.`}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
      onDoubleClick={() => set(null)} onKeyDown={onKeyDown} />
  );
}
