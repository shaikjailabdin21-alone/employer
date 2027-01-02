import { useState, useEffect } from 'react';
import { Plus, MessageSquareLock, Eye, AlertCircle } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function MyFeedback() {
  const { addToast } = useNotifications();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ category: 'workplace', subject: '', message: '' });

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      setItems(await opsService.listFeedback({ scope: 'own' }));
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setLoadError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await opsService.submitFeedback({
        ...form,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      addToast(res.message, 'success');
      setOpen(false);
      setForm({ category: 'workplace', subject: '', message: '' });
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'referenceCode', label: 'Ref', render: (f) => <span className="mono" style={{ color: '#e5e5e5', fontWeight: 700 }}>{f.referenceCode}</span> },
    { key: 'subject', label: 'Subject', render: (f) => <div><strong>{f.subject}</strong><div className="form-hint">{f.category}</div></div> },
    { key: 'status', label: 'Status', render: (f) => <span className={getStatusBadgeClass(f.status)}>{f.status}</span> },
    { key: 'adminResponse', label: 'Admin Response', render: (f) => f.adminResponse || <span className="form-hint">Pending review</span> },
    { key: 'createdAt', label: 'Submitted', render: (f) => formatDate(f.createdAt, true) },
    {
      key: 'actions',
      label: 'Details',
      render: (f) => (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(f)}>
          <Eye size={14} /> View
        </button>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Confidential Feedback</h1>
          <p className="page-description">Private channel visible strictly to you and authorized Administrators. Other roles cannot view your submissions.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          <Plus size={16} /> Submit Feedback
        </button>
      </div>

      {loadError && (
        <div className="alert alert-error" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {loadError}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="glass-card">
        {loading ? (
          <Loader label="Loading your submissions..." />
        ) : loadError && items.length === 0 ? (
          <div className="empty-state">
            <AlertCircle size={34} color="#ffffff" opacity={0.75} />
            <div style={{ fontWeight: 600 }}>Could not load confidential feedback</div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Try Again</button>
          </div>
        ) : (
          <DataTable columns={columns} data={items} emptyTitle="No confidential feedback submitted yet" />
        )}
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Submit Confidential Feedback" icon={<MessageSquareLock size={18} color="#ffffff" />}>
        <div className="alert alert-info">
          Your message content is encrypted in transit, restricted strictly to authorized Administrators, and excluded from Audit Log descriptions.
        </div>
        <form onSubmit={handleSubmit} className="form-grid form-grid-1">
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="workplace">Workplace</option><option value="management">Management</option><option value="process">Process</option>
              <option value="safety">Safety</option><option value="ethics">Ethics</option><option value="suggestion">Suggestion</option><option value="other">Other</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Subject *</label>
            <input className="form-control" required minLength={3} maxLength={160} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Confidential Message *</label>
            <textarea className="form-control" rows={5} required minLength={10} maxLength={4000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <span className="form-hint">Minimum 10 characters.</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Sending...' : 'Send Securely'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title={`Submission ${selected?.referenceCode || ''}`} icon={<MessageSquareLock size={18} color="#ffffff" />}>
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="badge badge-purple">{selected.category}</span>
              <span className={getStatusBadgeClass(selected.status)}>{selected.status}</span>
            </div>
            <div>
              <div className="form-hint">Subject</div>
              <strong>{selected.subject}</strong>
            </div>
            <div className="activity-item" style={{ flexDirection: 'column', gap: 4, borderColor: 'rgba(255,255,255,0.32)' }}>
              <div className="form-hint">Your Confidential Message</div>
              <p style={{ fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>{selected.message}</p>
            </div>
            <div className="activity-item" style={{ flexDirection: 'column', gap: 4 }}>
              <div className="form-hint">Administrator Response</div>
              <div style={{ fontSize: '0.88rem' }}>{selected.adminResponse || 'Pending review'}</div>
              {selected.reviewedAt && <div className="form-hint">Reviewed {formatDate(selected.reviewedAt, true)}</div>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
