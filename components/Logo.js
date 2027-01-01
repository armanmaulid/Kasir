// Logo MULIA STORE: tiga helai daun pandan yang melengkung keluar dari satu pangkal,
// helai tengah berwarna emas seperti bulir padi.
export default function Logo({ size = 40 }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} role="img" aria-label="Logo Mulia Store">
      <rect width="48" height="48" rx="13" fill="#123d28" />
      <path d="M22.4 42C13.5 37.5 8 26 9.2 12.5C17.6 17 24 28 22.4 42Z" fill="#8fd9ac" />
      <path d="M25.6 42C34.5 37.5 40 26 38.8 12.5C30.4 17 24 28 25.6 42Z" fill="#52b27f" />
      <path d="M24 43C20.2 33 20.2 18 24 5.5C27.8 18 27.8 33 24 43Z" fill="#f2d48a" />
      <path d="M24 38V14" stroke="#c99a3b" strokeWidth="1.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
