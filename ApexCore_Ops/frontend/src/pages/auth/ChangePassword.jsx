import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, AlertCircle, ShieldAlert } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/api';
import { getHomeRouteForRole } from '../../utils/formatters';

export default function ChangePassword() {
  const { user, mustChangePassword, refreshSession, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      await authService.changePassword(form);
      const updated = await refreshSession();
      navigate(getHomeRouteForRole(updated?.user?.role || user?.role), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Password change failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card fade-in">
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#e5e5e5', textTransform: 'uppercase' }}>
            {mustChangePassword ? 'Mandatory First-Login Security' : 'Update Credentials'}
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 4 }}>Set Permanent Password</h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            {mustChangePassword
              ? 'Your temporary credential will be permanently invalidated after this change.'
              : 'Update your account login password. Prior sessions will be invalidated.'}
          </p>
        </div>

        {mustChangePassword && (
          <div className="alert alert-warning">
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Action required for <strong>{user?.email}</strong> before accessing your dashboard.</span>
          </div>
        )}

        {error && <div className="alert alert-error"><AlertCircle size={16} /><span>{error}</span></div>}

        <form onSubmit={handleSubmit} className="form-grid form-grid-1">
          <div className="form-group">
            <label className="form-label">{mustChangePassword ? 'Temporary Password' : 'Current Password'}</label>
            <input type="password" className="form-control" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required autoComplete="current-password" />
          </div>
          <div className="form-group">
            <label className="form-label">New Permanent Password</label>
            <input type="password" className="form-control" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required autoComplete="new-password" />
            <span className="form-hint">You may use any password (1–128 characters).</span>
          </div>
          <div className="form-group">
            <label className="form-label">Confirm New Password</label>
            <input type="password" className="form-control" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} required autoComplete="new-password" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <KeyRound size={16} />
            <span>{loading ? 'Updating...' : 'Save Permanent Password'}</span>
          </button>
          <button type="button" className="btn btn-ghost" onClick={async () => { await logout(); navigate('/login'); }}>
            Sign Out
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}
