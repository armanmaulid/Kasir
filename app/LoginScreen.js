'use client';

import { useEffect, useRef, useState } from 'react';
import Logo from './Logo.js';
import Icon from './Icons.js';
import { login, fetchSession } from './api-client.js';

export default function LoginScreen({ storeName = 'MULIA STORE', onUnlocked }) {
  const [name, setName] = useState(storeName);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);
  const passRef = useRef(null);

  useEffect(() => { emailRef.current?.focus(); }, []);
  useEffect(() => {
    let alive = true;
    fetchSession().then((s) => {
      if (!alive || !s) return;
      if (s.storeName) setName(s.storeName);
    });
    return () => { alive = false; };
  }, []);

  async function submit(e) {
    e.preventDefault();
    const candidateEmail = email.trim();
    if (!candidateEmail) { setErr('Masukkan email Anda.'); emailRef.current?.focus(); return; }
    if (!password) { setErr('Masukkan password Anda.'); passRef.current?.focus(); return; }
    setBusy(true);
    setErr('');
    try {
      await login(candidateEmail, password);
      onUnlocked?.();
    } catch (e2) {
      setErr(e2.message || 'Gagal masuk.');
      setBusy(false);
      passRef.current?.focus();
      passRef.current?.select();
    }
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="login-brand">
          <Logo size={48} />
          <div>
            <div className="login-brand-name">{name}</div>
            <div className="login-brand-tag">Kasir Toko</div>
          </div>
        </div>
        <div className="login-copy">
          <h1>Catat penjualan rapi, stok selalu terkendali.</h1>
          <p>Semua transaksi, stok barang, paket, dan rekap omzet ada dalam satu tempat yang mudah dipakai.</p>
          <ul className="login-points">
            <li><span><Icon name="shield" size={18} /></span> Data toko terkunci dan hanya bisa dibuka dengan akun kasir.</li>
            <li><span><Icon name="package" size={18} /></span> Stok berkurang otomatis setiap transaksi selesai.</li>
            <li><span><Icon name="chart" size={18} /></span> Rekap harian sampai tahunan siap dilihat kapan saja.</li>
          </ul>
        </div>
        <div className="login-hero-foot">© {new Date().getFullYear()} {name}</div>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit} noValidate>
          <div className="login-badge"><Icon name="lock" size={14} /> Area kasir</div>
          <h2>Selamat datang kembali</h2>
          <p className="login-sub">Masuk dengan email dan password akun Anda.</p>

          <div className="login-field">
            <label className="login-label" htmlFor="kasir-email">Email</label>
            <div className="login-input">
              <Icon name="mail" size={18} />
              <input
                id="kasir-email"
                ref={emailRef}
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (err) setErr(''); }}
                aria-invalid={err ? 'true' : undefined}
                aria-describedby={err ? 'kasir-login-err' : undefined}
              />
            </div>
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="kasir-password">Password</label>
            <div className="login-input">
              <Icon name="lock" size={18} />
              <input
                id="kasir-password"
                ref={passRef}
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (err) setErr(''); }}
                aria-invalid={err ? 'true' : undefined}
                aria-describedby={err ? 'kasir-login-err' : undefined}
              />
              <button
                type="button"
                className="login-eye"
                aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
                title={show ? 'Sembunyikan password' : 'Tampilkan password'}
                onClick={() => setShow(!show)}
              >
                <Icon name={show ? 'eyeoff' : 'eye'} size={18} />
              </button>
            </div>
          </div>

          {err && <div id="kasir-login-err" className="login-error" role="alert">{err}</div>}
          <button type="submit" className="login-submit" disabled={busy}>
            {busy ? 'Memeriksa...' : 'Masuk ke Kasir'}
          </button>
          <p className="login-note"><a href="/belanja">Pelanggan? Pesan online di sini →</a></p>
          <p className="login-note"><Icon name="shield" size={14} /> Sesi berakhir otomatis setelah 12 jam atau saat menekan Keluar.</p>
        </form>
      </section>
    </div>
  );
}
