'use client';

import { useState } from 'react';
import Icon from './Icons.js';

const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// Foto barang; kalau belum ada atau gagal dimuat, tampilkan inisial.
export default function Thumb({ name, image, bundle = false, className = 'product-thumb', emptyClass = '', alt = '' }) {
  const [broken, setBroken] = useState('');
  if (image && broken !== image) {
    return <img className={className} src={image} alt={alt} loading="lazy" onError={() => setBroken(image)} />;
  }
  return (
    <div className={[className, emptyClass, bundle && 'bundle'].filter(Boolean).join(' ')} aria-hidden="true">
      {bundle ? <Icon name="package" size={20} /> : initials(name)}
    </div>
  );
}
