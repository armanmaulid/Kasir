'use client';

import { useState } from 'react';
import Icon from './Icons.js';

export const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// Foto barang; kalau belum ada atau gagal dimuat, tampilkan inisial.
export default function Thumb({ name, image, bundle = false }) {
  const [broken, setBroken] = useState('');
  if (image && broken !== image) {
    return <img className="product-thumb" src={image} alt="" loading="lazy" onError={() => setBroken(image)} />;
  }
  return (
    <div className={'product-thumb' + (bundle ? ' bundle' : '')} aria-hidden="true">
      {bundle ? <Icon name="package" size={20} /> : initials(name)}
    </div>
  );
}
