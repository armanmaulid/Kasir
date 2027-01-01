import Logo from './Logo.js';

export default function Splash({ name, message }) {
  return (
    <div className="splash">
      <div className="splash-inner">
        <Logo size={56} />
        {name && <div className="splash-name">{name}</div>}
        <div className="splash-spin" aria-hidden="true" />
        <p role="status">{message}</p>
      </div>
    </div>
  );
}
