'use client';

import { useCallback, useEffect, useState } from 'react';
import StaffPage from '../StaffPage.js';
import { api } from '../api-client.js';
import { waNumber } from '../../lib/wa.js';
import Reorder from './Reorder.js';

const FIELDS = [['name', 'Nama supplier'], ['contact', 'Kontak person'], ['phone', 'Telepon / WhatsApp'], ['email', 'Email'], ['address', 'Alamat'], ['note', 'Catatan']];
const EMPTY = { name: '', contact: '', phone: '', email: '', address: '', note: '' };

function Suppliers() {
  const [list, setList] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const load = useCallback(() => api('/api/suppliers').then((r) => setList(r.suppliers)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function run(request, after) {
    setError('');
    try { await request(); after?.(); await load(); } catch (e) { setError(e.message); }
  }
  const save = (e) => { e.preventDefault(); run(() => api('/api/suppliers', { method: 'POST', body: JSON.stringify(f) }), () => setF(EMPTY)); };

  return (
    <>
      {error && <div className="errbar" role="alert">{error}</div>}
      <Reorder suppliers={list} />
      <form className="panel stack-item" onSubmit={save}>
        <h3 className="panel-title">{f.id ? 'Ubah supplier' : 'Tambah supplier'}</h3>
        {FIELDS.map(([k, label]) => (
          <label className="lbl" key={k}>{label}
            <input value={f[k]} required={k === 'name'} maxLength={300} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </label>
        ))}
        <div className="row-actions">
          <button className="btn btn-primary btn-sm">Simpan</button>
          {f.id && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setF(EMPTY)}>Batal</button>}
        </div>
      </form>
      {list.map((s) => (
        <section className="panel stack-item" key={s.id}>
          <h3 className="panel-title">{s.name}</h3>
          <p>{[s.contact, s.phone, s.email, s.address, s.note].filter(Boolean).join(' · ')}</p>
          <div className="row-actions">
            {waNumber(s.phone) && <a className="btn btn-secondary btn-sm" href={'https://wa.me/' + waNumber(s.phone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setF(s); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Ubah</button>
            <button type="button" className="btn-text danger" onClick={() => window.confirm(`Hapus supplier ${s.name}?`) && run(() => api('/api/suppliers?id=' + s.id, { method: 'DELETE' }))}>Hapus</button>
          </div>
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return <StaffPage active="supplier" subtitle="Kontak pemasok dan pesan stok" adminOnly>{() => <Suppliers />}</StaffPage>;
}
