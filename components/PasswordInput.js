'use client';

import { useState } from 'react';
import Icon from './Icons.js';

// Isian password baru dengan tombol lihat, supaya salah ketik ketahuan sebelum disimpan.
export default function PasswordInput(props) {
  const [show, setShow] = useState(false);
  const label = show ? 'Sembunyikan password' : 'Tampilkan password';
  return (
    <div className="pass-input">
      <input type={show ? 'text' : 'password'} required minLength={8} maxLength={200} autoComplete="new-password" {...props} />
      <button type="button" className="icon-btn" aria-label={label} title={label} onClick={() => setShow(!show)}>
        <Icon name={show ? 'eyeoff' : 'eye'} />
      </button>
    </div>
  );
}
