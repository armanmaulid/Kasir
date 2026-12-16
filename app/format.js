export const rp = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

// `at` dari server berbentuk 'YYYY-MM-DDTHH:MM:SS' dalam zona waktu toko (tanpa konversi di browser).
function parts(at) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(at || '');
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
}

export function fmtDateTime(at) {
  const d = parts(at);
  if (!d) return '';
  const date = d.toLocaleDateString('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('id-ID', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
  return `${date}, ${time}`;
}

export function fmtTime(at) {
  const d = parts(at);
  return d ? d.toLocaleTimeString('id-ID', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':') : '';
}

// ymd: 'YYYY-MM-DD'
function ymdDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function periodLabel(period, start, end) {
  const s = ymdDate(start);
  const f = (d, o) => d.toLocaleDateString('id-ID', { timeZone: 'UTC', ...o });
  if (period === 'day') return f(s, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  if (period === 'week') {
    const e = ymdDate(end);
    return `${f(s, { day: 'numeric', month: 'short' })} – ${f(e, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }
  if (period === 'month') return f(s, { month: 'long', year: 'numeric' });
  return f(s, { year: 'numeric' });
}
