import Icon from './Icons.js';
import { SORTS } from '@/lib/sort.js';

// Pil "urutkan". Daftar pilihannya memakai <select> bawaan HP yang menutupi pil.
export default function SortSelect({ value, onChange }) {
  const current = SORTS.find(([key]) => key === value) || SORTS[0];
  return (
    <div className="sort-pill">
      <Icon name="sort" size={18} />
      <span aria-hidden="true">{current[2]}</span>
      <select aria-label="Urutkan barang" value={current[0]} onChange={(e) => onChange(e.target.value)}>
        {SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </div>
  );
}
