import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle, Eye, EyeOff } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';
import { getHomeRouteForRole } from '../../utils/formatters';

const JOB_ROLES = [
  { value: 'Designer', label: 'Designer' },
  { value: 'Developer', label: 'Developer' },
  { value: 'CO', label: 'CO (Chief Officer / Co-Founder)' },
  { value: 'COO', label: 'COO (Chief Operating Officer)' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    jobRole: 'Developer',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }
    setLoading(true);
    try {
      const data = await register({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
      });
      navigate(getHomeRouteForRole(data.user.role), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card fade-in">
        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', color: 'var(--accent-cyan)', textTransform: 'uppercase' }}>
            Account Registration
          </div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 800, marginTop: 4 }}>Create Account</h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            Register your FULLNESS LABS RECORDS account to enter your dashboard immediately.
          </p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid form-grid-1">
          <div className="form-group">
            <label className="form-label" htmlFor="reg-name">Full Name</label>
            <input id="reg-name" name="name" className="form-control" value={form.name} onChange={handleChange} required placeholder="Jane Doe" autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-email">Email</label>
            <input id="reg-email" name="email" type="email" className="form-control" value={form.email} onChange={handleChange} required placeholder="jane@fullnesslabs.local" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-job-role">Role</label>
            <select id="reg-job-role" name="jobRole" className="form-control" value={form.jobRole} onChange={handleChange} required>
              {JOB_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input id="reg-password" name="password" type={showPassword ? 'text' : 'password'} className="form-control" value={form.password} onChange={handleChange} required placeholder="Enter any password" autoComplete="new-password" />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-confirm">Confirm Password</label>
            <div style={{ position: 'relative' }}>
              <input id="reg-confirm" name="confirmPassword" type={showConfirm ? 'text' : 'password'} className="form-control" value={form.confirmPassword} onChange={handleChange} required placeholder="Re-enter your password" autoComplete="new-password" />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                aria-label="Toggle confirm password visibility"
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 6, padding: '11px 16px' }} disabled={loading}>
            <UserPlus size={17} />
            <span>{loading ? 'Creating Account...' : 'Create Account & Open Dashboard'}</span>
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: 'center', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>Sign In</Link>
        </div>
      </div>
    </AuthLayout>
  );
}
