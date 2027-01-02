import { useState, useEffect, useMemo } from 'react';
import { MessageSquareLock } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function Feedback({ embedded = false } = {}) {
  const { addToast } = useNotifications();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState('reviewed');
  const [adminResponse, setAdminResponse] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setItems(await opsService.listFeedback({ scope: 'all' }));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((f) => {
      if (statusFilter && f.status !== statusFilter) return false;
      if (!q) return true;
      return [f.referenceCode, f.subject, f.category, f.submittedBy?.name, f.employee?.employeeId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [items, search, statusFilter]);

  const handleReview = async (e) => {
    e.preventDefault();
    try {
      await opsService.reviewFeedback(selected._id, { status, adminResponse });
      addToast('Confidential feedback review saved.', 'success');
      setSelected(null);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'referenceCode', label: 'Ref', render: (f) => <span className="mono" style={{ color: '#e5e5e5', fontWeight: 700 }}>{f.referenceCode}</span> },
    { key: 'submittedBy', label: 'Submitter', render: (f) => <div><strong>{f.submittedBy?.name}</strong><div className="form-hint">{f.employee?.employeeId || f.submittedBy?.role}</div></div> },
    { key: 'subject', label: 'Subject', render: (f) => <div><strong>{f.subject}</strong><div className="form-hint">{f.category}</div></div> },
    { key: 'status', label: 'Status', render: (f) => <span className={getStatusBadgeClass(f.status)}>{f.status}</span> },
    { key: 'createdAt', label: 'Submitted', render: (f) => formatDate(f.createdAt, true) },
    {
      key: 'actions',
      label: 'Action',
      render: (f) => (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSelected(f); setStatus(f.status === 'submitted' ? 'reviewed' : f.status); setAdminResponse(f.adminResponse || ''); }}>
          <MessageSquareLock size={14} /> Open
        </button>
      ),
    },
  ];

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Confidential Feedback</h1>
            <p className="page-description">Restricted exclusively to authorized Administrators and each submitter. Message content is omitted from Audit Logs.</p>
          </div>
        </div>
      )}

      {embedded && (
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <MessageSquareLock size={16} />
          <span>Confidential submissions are restricted exclusively to authorized Administrators and each submitter. Message content is omitted from Audit Logs.</span>
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search ref, submitter, subject..."
          filters={[
            {
              id: 'status',
              label: 'Feedback status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 165,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'submitted', label: 'Submitted' },
                { value: 'reviewed', label: 'Reviewed' },
                { value: 'addressed', label: 'Addressed' },
              ],
            },
          ]}
          countLabel={`${filteredItems.length} submission${filteredItems.length === 1 ? '' : 's'}`}
        />

        {loading ? <Loader label="Loading confidential submissions..." /> : <DataTable columns={columns} data={filteredItems} emptyTitle="No confidential feedback found" />}
      </div>

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title={`Confidential Submission ${selected?.referenceCode || ''}`} icon={<MessageSquareLock size={18} color="#ffffff" />}>
        {selected && (
          <form onSubmit={handleReview} className="form-grid form-grid-1">
            <div className="activity-item" style={{ flexDirection: 'column', gap: 6, borderColor: 'rgba(255,255,255,0.32)' }}>
              <strong>{selected.subject}</strong>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{selected.message}</p>
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="submitted">Submitted</option>
                <option value="reviewed">Reviewed</option>
                <option value="addressed">Addressed</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Response to Submitter</label>
              <textarea className="form-control" value={adminResponse} onChange={(e) => setAdminResponse(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Review</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
