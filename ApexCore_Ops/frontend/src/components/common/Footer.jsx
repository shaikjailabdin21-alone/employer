export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="footer-brand">
        <div className="brand-mark" style={{ width: 22, height: 22, boxShadow: 'none' }}>
          <img src="/logo.png" alt="FULLNESS LABS RECORDS" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        </div>
        <span>
          <strong style={{ color: 'var(--text-secondary)' }}>FULLNESS LABS RECORDS</strong> · One Platform. Complete Control.
        </span>
      </div>
      <div>Encrypted Operations · Immutable Audit Trail · RBAC Protected</div>
    </footer>
  );
}
