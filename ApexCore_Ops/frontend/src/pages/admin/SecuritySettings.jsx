import { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Mail, AlertTriangle } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function SecuritySettings({ embedded = false } = {}) {
  const { user, setStepUpStatus } = useAuth();
  const { addToast } = useNotifications();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ loginPassword: '', currentStepUpPassword: '', newStepUpPassword: '', confirmStepUpPassword: '' });
  const [saving, setSaving] = useState(false);

  const [resetModules, setResetModules] = useState([]);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const stepUp = useStepUpAction(addToast);

  const load = async () => {
    setLoading(true);
    try {
      const data = await opsService.getSecurityStatus();
      setStatus(data);
      setStepUpStatus(data.stepUp);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStepUpSubmit = async (e) => {
    e.preventDefault();
    if (form.newStepUpPassword !== form.confirmStepUpPassword) {
      addToast('Step-up passwords do not match.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = status?.stepUp?.configured
        ? await opsService.changeStepUp({
            currentStepUpPassword: form.currentStepUpPassword,
            newStepUpPassword: form.newStepUpPassword,
            confirmStepUpPassword: form.confirmStepUpPassword,
          })
        : await opsService.setupStepUp({
            loginPassword: form.loginPassword,
            newStepUpPassword: form.newStepUpPassword,
            confirmStepUpPassword: form.confirmStepUpPassword,
          });
      addToast(res.message, 'success');
      setForm({ loginPassword: '', currentStepUpPassword: '', newStepUpPassword: '', confirmStepUpPassword: '' });
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const executeReset = async (stepUpAuth) => {
    const res = await opsService.systemReset({ modules: resetModules, confirmPhrase }, stepUpAuth);
    addToast(res.message, 'success');
    setConfirmPhrase('');
    setResetModules([]);
    load();
  };

  if (loading) return <Loader label="Loading security telemetry..." />;

  const toggleMod = (mod) =>
    setResetModules((prev) => (prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]));

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Admin Security Settings</h1>
            <p className="page-description">Configure your individual Step-up password, inspect SMTP and audit chain integrity, and Owner safeguards.</p>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Lock size={18} color="#22d3ee" /> {status?.stepUp?.configured ? 'Rotate Step-up Password' : 'Configure Step-up Password'}</div>
            <span className={`badge ${status?.stepUp?.configured ? 'badge-success' : 'badge-warning'}`}>
              {status?.stepUp?.configured ? 'Active' : 'Not Set'}
            </span>
          </div>
          <p className="form-hint" style={{ marginBottom: 14 }}>
            Each Admin maintains a separate Step-up secret (distinct from login password). Five failed attempts trigger a 5-minute lockout.
          </p>
          <form onSubmit={handleStepUpSubmit} className="form-grid form-grid-1" autoComplete="off">
            {!status?.stepUp?.configured ? (
              <div className="form-group">
                <label className="form-label">Current Account Login Password</label>
                <input type="password" className="form-control" required value={form.loginPassword} onChange={(e) => setForm({ ...form, loginPassword: e.target.value })} autoComplete="current-password" />
              </div>
            ) : (
              <div className="form-group">
                <label className="form-label">Current Step-up Password</label>
                <input type="password" className="form-control" required value={form.currentStepUpPassword} onChange={(e) => setForm({ ...form, currentStepUpPassword: e.target.value })} autoComplete="new-password" />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">New Step-up Password</label>
              <input type="password" className="form-control" required value={form.newStepUpPassword} onChange={(e) => setForm({ ...form, newStepUpPassword: e.target.value })} autoComplete="new-password" />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm New Step-up Password</label>
              <input type="password" className="form-control" required value={form.confirmStepUpPassword} onChange={(e) => setForm({ ...form, confirmStepUpPassword: e.target.value })} autoComplete="new-password" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : status?.stepUp?.configured ? 'Rotate Step-up Secret' : 'Enable Step-up Security'}
            </button>
          </form>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><ShieldCheck size={18} color="#34d399" /> Platform Security Status</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="activity-item">
              <span>Step-up Remaining Attempts</span>
              <span className="badge badge-info">{status?.stepUp?.remainingAttempts ?? 5} / {status?.stepUp?.maxAttempts ?? 5}</span>
            </div>
            <div className="activity-item">
              <span>Step-up Last Configured</span>
              <span>{formatDate(status?.stepUp?.stepUpSetAt, true)}</span>
            </div>
            <div className="activity-item">
              <span>Audit Chain Integrity</span>
              <span className={`badge ${status?.auditIntegrity?.valid ? 'badge-success' : 'badge-danger'}`}>
                {status?.auditIntegrity?.valid ? `Verified (${status.auditIntegrity.totalChecked})` : 'Anomaly'}
              </span>
            </div>
            <div className="activity-item">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={15} /> SMTP Email Delivery</span>
              <span className={`badge ${status?.smtp?.verified ? 'badge-success' : 'badge-warning'}`}>
                {status?.smtp?.verified ? 'Connected' : status?.smtp?.configured ? 'Error' : 'Not Configured'}
              </span>
            </div>
            {!status?.smtp?.verified && (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                <span>{status?.smtp?.reason}</span>
              </div>
            )}
            <div className="activity-item">
              <span>Active Admin Accounts</span>
              <strong>{status?.summary?.activeAdmins ?? 0}</strong>
            </div>
            <div className="activity-item">
              <span>Disabled / Former Accounts</span>
              <strong>{status?.summary?.disabledAccounts ?? 0}</strong>
            </div>
          </div>
        </div>
      </div>

      {user?.isOwner && (
        <div className="glass-card" style={{ borderColor: 'rgba(244,63,94,0.38)' }}>
          <div className="card-header">
            <div className="card-title"><AlertTriangle size={18} color="#fb7185" /> Owner-Only Scoped System Reset</div>
            <span className="badge badge-danger">Owner Safeguard</span>
          </div>
          <p className="form-hint" style={{ marginBottom: 14 }}>
            Strictly restricted to the Owner / Super Admin. Automatically captures a protected safety backup and <strong>ALWAYS preserves Audit History</strong> and its immutability protections.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            {['notifications', 'requests', 'feedback', 'tests', 'policies', 'projects', 'teams', 'departments'].map((mod) => (
              <label key={mod} className="activity-item" style={{ cursor: 'pointer', gap: 8, textTransform: 'capitalize' }}>
                <input type="checkbox" checked={resetModules.includes(mod)} onChange={() => toggleMod(mod)} />
                <span>{mod}</span>
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input className="form-control mono" style={{ maxWidth: 280 }} placeholder='Type "RESET APEXCORE"' value={confirmPhrase} onChange={(e) => setConfirmPhrase(e.target.value)} />
            <button
              type="button"
              className="btn btn-danger"
              disabled={resetModules.length === 0 || confirmPhrase !== 'RESET APEXCORE'}
              onClick={() => stepUp.requestStepUp(executeReset, 'execute Owner scoped system reset')}
            >
              Execute Scoped Reset
            </button>
          </div>
        </div>
      )}

      <StepUpModal
        isOpen={stepUp.isOpen}
        onClose={stepUp.closeStepUp}
        onVerified={stepUp.handleVerified}
        actionLabel={stepUp.actionLabel}
      />
    </div>
  );
}
