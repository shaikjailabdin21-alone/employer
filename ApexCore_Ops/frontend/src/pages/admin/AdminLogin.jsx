import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Eye, EyeOff, AlertCircle, Lock } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import Loader from '../../components/common/Loader';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';

export default function AdminLogin() {
  const { user, isAuthenticated, mustChangePassword, loading: authLoading, login, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role === 'admin') {
      navigate(mustChangePassword ? '/change-password' : '/admin/dashboard', { replace: true });
    }
  }, [authLoading, isAuthenticated, mustChangePassword, user, navigate]);

  if (authLoading) return <Loader label="Checking Administrator session..." />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login(email.trim(), password);
      if (data.user.role !== 'admin') {
        await logout();
        setError('This portal is restricted to Administrator accounts. Please sign in with an Admin account.');
        return;
      }
      navigate(data.mustChangePassword ? '/change-password' : '/admin/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Administrator sign in failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card fade-in" style={{ borderColor: 'rgba(255, 255, 255, 0.36)' }}>
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: '#e5e5e5', textTransform: 'uppercase' }}>
            <ShieldCheck size={14} /> Administrator Portal
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: 6 }}>Admin Sign In</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            Sign in with your Administrator credentials to view company workforce, role-wise project completion, and employee certificates.
          </p>
        </div>

        {isAuthenticated && user?.role !== 'admin' && (
          <div className="alert alert-warning">
            <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Currently signed in as <strong>{user?.email}</strong> ({user?.role}). Sign in below with an Administrator account to open the Admin Dashboard.
            </span>
          </div>
        )}

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid form-grid-1">
          <div className="form-group">
            <label className="form-label" htmlFor="admin-email">Administrator Email</label>
            <input
              id="admin-email"
              type="email"
              className="form-control"
              placeholder="admin@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="admin-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                }}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8, padding: '11px 16px' }} disabled={loading}>
            <ShieldCheck size={17} />
            <span>{loading ? 'Verifying Admin...' : 'Open Admin Portal'}</span>
          </button>
        </form>

        <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-subtle)', fontSize: '0.84rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
          Employee login?{' '}
          <Link to="/login" style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
            Go to Standard Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
