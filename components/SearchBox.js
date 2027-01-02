import Icon from './Icons.js';

// Kotak cari dengan tombol hapus. Sisa properti diteruskan ke <input>.
export default function SearchBox({ value, onChange, onClear, clearProps, inputRef, ...input }) {
  return (
    <div className="search-box">
      <Icon name="search" size={20} />
      <input ref={inputRef} enterKeyHint="search" value={value} onChange={(e) => onChange(e.target.value)} {...input} />
      {value && (
        <button type="button" className="search-clear" aria-label="Hapus pencarian" onClick={onClear || (() => onChange(''))} {...clearProps}>
          <Icon name="close" size={15} />
        </button>
      )}
    </div>
  );
}
