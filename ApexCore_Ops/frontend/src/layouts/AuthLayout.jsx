import { ShieldCheck, Lock, Activity, DatabaseBackup } from 'lucide-react';

export default function AuthLayout({ children }) {
  return (
    <div className="auth-shell">
      <div className="auth-showcase">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 44 }}>
            <div className="brand-mark" style={{ width: 52, height: 52 }}>
              <img src="/logo.png" alt="FULLNESS LABS RECORDS" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </div>
            <div>
              <div className="brand-org" style={{ fontSize: '0.72rem' }}>FULLNESS LABS</div>
              <div className="brand-name" style={{ fontSize: '1.35rem' }}>RECORDS</div>
            </div>
          </div>

          <h1 style={{ fontSize: '2.55rem', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.03em', maxWidth: 520 }}>
            One Platform.{' '}
            <span style={{ background: 'var(--grad-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Complete Control.
            </span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.02rem', marginTop: 16, maxWidth: 490, lineHeight: 1.65 }}>
            Centralized enterprise operations platform unifying employee lifecycle, teams, projects,
            weekly assessments, policies, confidential feedback, audit trails, and encrypted backups.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <ShieldCheck size={20} color="#ffffff" style={{ marginBottom: 8 }} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Four-Role RBAC</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                Backend-enforced Admin, HR, Team Leader &amp; Employee permissions.
              </div>
            </div>
            <div className="auth-feature-item">
              <Lock size={20} color="#e5e5e5" style={{ marginBottom: 8 }} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Step-up Security</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                Separate admin secret with 5-attempt / 5-minute lockout protection.
              </div>
            </div>
            <div className="auth-feature-item">
              <Activity size={20} color="#d4d4d4" style={{ marginBottom: 8 }} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Immutable Audit Log</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                Append-only, hash-chained compliance trail preserved across resets.
              </div>
            </div>
            <div className="auth-feature-item">
              <DatabaseBackup size={20} color="#ffffff" style={{ marginBottom: 8 }} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>AES-256-GCM Backups</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                Tamper-evident encrypted archives with safe verification &amp; restore.
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          © {new Date().getFullYear()} FULLNESS LABS RECORDS. Protected Enterprise Portal.
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-mobile-brand">
          <div className="brand-mark" style={{ width: 44, height: 44 }}>
            <img src="/logo.png" alt="FULLNESS LABS RECORDS" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          </div>
          <div>
            <div className="brand-org">FULLNESS LABS</div>
            <div className="brand-name" style={{ fontSize: '1.15rem' }}>RECORDS</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
