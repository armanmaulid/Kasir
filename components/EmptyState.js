import Icon from './Icons.js';

export default function EmptyState({ icon, title, action, children }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={icon} size={26} /></div>
      <div><strong>{title}</strong><p>{children}</p></div>
      {action}
    </div>
  );
}
