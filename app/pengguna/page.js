'use client';

import { useCallback, useEffect, useState } from 'react';
import StaffPage from '../StaffPage.js';
import { api } from '../api-client.js';

const EMPTY = { name: '', email: '', password: '', role: 'kasir' };

function Users({ me }) {
  const [list, setList] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [msg, setMsg] = useState(null);
  const load = useCallback(() => api('/api/users').then((r) => setList(r.users)).catch((e) => setMsg({ err: true, text: e.message })), []);
  useEffect(() => { load(); }, [load]);

  async function run(request, done) {
    setMsg(null);
    try { await request(); done?.(); setMsg({ text: 'Tersimpan.' }); await load(); }
    catch (e) { setMsg({ err: true, text: e.message }); }
  }
  const post = (body) => api('/api/users', { method: 'POST', body: JSON.stringify(body) });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function reset(u) {
    const password = window.prompt(`Password baru untuk ${u.name} (minimal 8 karakter)`);
    if (password) run(() => post({ id: u.id, password }));
  }

  return (
    <>
      <h2 className="page-title">Pengguna</h2>
      {msg && <div className={msg.err ? 'errbar' : 'hint'} role="status">{msg.text}</div>}
      <form className="panel stack-item" onSubmit={(e) => { e.preventDefault(); run(() => post(f), () => setF(EMPTY)); }}>
        <h3 className="panel-title">Tambah admin / kasir</h3>
        <label className="lbl">Nama<input required maxLength={60} value={f.name} onChange={set('name')} /></label>
        <label className="lbl">Email<input type="email" required autoComplete="off" value={f.email} onChange={set('email')} /></label>
        <label className="lbl">Password (minimal 8 karakter)<input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} /></label>
        <label className="lbl">Peran
          <select value={f.role} onChange={set('role')}><option value="kasir">Kasir</option><option value="admin">Admin</option></select>
        </label>
        <div className="row-actions"><button className="btn btn-primary btn-sm">Tambah</button></div>
      </form>
      {list.map((u) => (
        <section className="panel stack-item" key={u.id}>
          <h3 className="panel-title">{u.name} <span className="badge">{u.role.toUpperCase()}</span>{u.id === me.id && ' (Anda)'}</h3>
          <p className="panel-sub">{u.email}</p>
          <div className="row-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => reset(u)}>Ganti password</button>
            {u.id !== me.id && <button type="button" className="btn-text danger" onClick={() => window.confirm(`Hapus akun ${u.name}?`) && run(() => api('/api/users?id=' + u.id, { method: 'DELETE' }))}>Hapus</button>}
          </div>
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return <StaffPage active="pengguna" subtitle="Akun admin dan kasir" adminOnly>{(me) => <Users me={me} />}</StaffPage>;
}
