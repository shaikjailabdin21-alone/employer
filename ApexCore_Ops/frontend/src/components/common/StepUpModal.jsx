import { useState, useEffect } from 'react';
import { ShieldAlert, Eye, EyeOff, Lock } from 'lucide-react';
import Modal from './Modal';
import { opsService } from '../../services/opsService';
import { getApiErrorMessage } from '../../services/api';

/**
 * Reusable Admin Step-up Security verification prompt.
 * Autofill-hardened (uses non-credential field naming and autoComplete="new-password").
 * Shows remaining attempts and lockout duration accurately from backend responses.
 */
export default function StepUpModal({
  isOpen,
  onClose,
  onVerified,
  actionLabel = 'perform this sensitive operation',
}) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError('');
      setShow(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (lockSeconds <= 0) return undefined;
    const t = setInterval(() => setLockSeconds((s) => Math.max(s - 1, 0)), 1000);
    return () => clearInterval(t);
  }, [lockSeconds]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await opsService.verifyStepUp(password);
      setPassword('');
      setRemainingAttempts(5);
      onVerified({ stepUpToken: data.stepUpToken });
    } catch (err) {
      const details = err?.response?.data?.details;
      if (typeof details?.remainingAttempts === 'number') {
        setRemainingAttempts(details.remainingAttempts);
      }
      if (typeof details?.remainingLockSeconds === 'number') {
        setLockSeconds(details.remainingLockSeconds);
      }
      setError(getApiErrorMessage(err, 'Step-up verification failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Admin Step-up Security"
      size="sm"
      icon={<ShieldAlert size={19} color="#22d3ee" />}
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 16 }}>
        Enter your individual <strong style={{ color: 'var(--text-primary)' }}>Step-up password</strong> to{' '}
        {actionLabel}. This is separate from your account login password.
      </p>

      {error && (
        <div className="alert alert-error">
          <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div>{error}</div>
            {remainingAttempts !== null && remainingAttempts > 0 && (
              <div style={{ fontSize: '0.78rem', marginTop: 4 }}>
                Remaining attempts before 5-minute lockout: <strong>{remainingAttempts}</strong>
              </div>
            )}
            {lockSeconds > 0 && (
              <div style={{ fontSize: '0.78rem', marginTop: 4 }}>
                Locked for <strong>{lockSeconds}s</strong>
              </div>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off">
        {/* Dummy hidden field prevents browser password managers from autofilling login credentials */}
        <input type="text" name="prevent_autofill_user" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
        <div className="form-group" style={{ marginBottom: 18 }}>
          <label className="form-label" htmlFor="stepup-secret-input">
            Step-up Password
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="stepup-secret-input"
              name="apex_stepup_challenge"
              type={show ? 'text' : 'password'}
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter separate Step-up secret"
              autoComplete="new-password"
              data-lpignore="true"
              data-1p-ignore="true"
              disabled={loading || lockSeconds > 0}
              required
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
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
              aria-label="Toggle visibility"
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading || lockSeconds > 0}>
            {loading ? 'Verifying...' : 'Verify & Proceed'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
