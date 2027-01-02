import { useState, useEffect } from 'react';
import { Plus, Inbox, Eye, AlertCircle } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function MyRequests() {
  const { addToast } = useNotifications();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ category: 'leave', priority: 'medium', subject: '', description: '' });

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      setRequests(await opsService.listRequests({ scope: 'own' }));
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
      const res = await opsService.createRequest({
        ...form,
        subject: form.subject.trim(),
        description: form.description.trim(),
      });
      addToast(res.message, 'success');
      setOpen(false);
      setForm({ category: 'leave', priority: 'medium', subject: '', description: '' });
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'ticketNumber', label: 'Ticket', render: (r) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{r.ticketNumber}</span> },
    { key: 'subject', label: 'Subject', render: (r) => <div><strong>{r.subject}</strong><div className="form-hint">{r.category} · {r.priority}</div></div> },
    { key: 'status', label: 'Status', render: (r) => <span className={getStatusBadgeClass(r.status)}>{r.status.replace('_', ' ')}</span> },
    { key: 'adminResponse', label: 'Admin Response', render: (r) => r.adminResponse || <span className="form-hint">Awaiting review</span> },
    { key: 'createdAt', label: 'Submitted', render: (r) => formatDate(r.createdAt, true) },
    {
      key: 'actions',
      label: 'Details',
      render: (r) => (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(r)}>
          <Eye size={14} /> View
        </button>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Requests</h1>
          <p className="page-description">Submit and track your personal operational, leave, equipment, or access requests.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          <Plus size={16} /> New Request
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
          <Loader label="Loading your requests..." />
        ) : loadError && requests.length === 0 ? (
          <div className="empty-state">
            <AlertCircle size={34} color="#ffffff" opacity={0.75} />
            <div style={{ fontWeight: 600 }}>Could not load requests</div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Try Again</button>
          </div>
        ) : (
          <DataTable columns={columns} data={requests} emptyTitle="No requests submitted yet" />
        )}
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Submit Request" icon={<Inbox size={18} color="#ffffff" />}>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="leave">Leave</option><option value="equipment">Equipment</option><option value="access">Access</option>
              <option value="document">Document</option><option value="schedule">Schedule</option><option value="other">Other</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select className="form-control" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="form-group span-2">
            <label className="form-label">Subject *</label>
            <input className="form-control" required minLength={3} maxLength={160} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </div>
          <div className="form-group span-2">
            <label className="form-label">Details *</label>
            <textarea className="form-control" rows={4} required minLength={5} maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title={`Request ${selected?.ticketNumber || ''}`} icon={<Inbox size={18} color="#ffffff" />}>
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="badge badge-info">{selected.category} · {selected.priority}</span>
              <span className={getStatusBadgeClass(selected.status)}>{selected.status.replace('_', ' ')}</span>
            </div>
            <div>
              <div className="form-hint">Subject</div>
              <strong>{selected.subject}</strong>
            </div>
            <div>
              <div className="form-hint">Submitted Description</div>
              <p style={{ fontSize: '0.9rem', whiteSpace: 'pre-wrap', color: 'var(--text-secondary)' }}>{selected.description}</p>
            </div>
            <div className="activity-item" style={{ flexDirection: 'column', gap: 4 }}>
              <div className="form-hint">Administrator Response</div>
              <div style={{ fontSize: '0.88rem' }}>{selected.adminResponse || 'Awaiting review'}</div>
              {selected.respondedAt && <div className="form-hint">Updated {formatDate(selected.respondedAt, true)}</div>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
