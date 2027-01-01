import { useState, useEffect, useMemo } from 'react';
import { MessageSquare } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function Requests({ embedded = false } = {}) {
  const { addToast } = useNotifications();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState('in_review');
  const [adminResponse, setAdminResponse] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setRequests(await opsService.listRequests({ scope: 'all' }));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return [r.ticketNumber, r.subject, r.category, r.priority, r.requester?.name, r.employee?.employeeId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [requests, search, statusFilter]);

  const handleRespond = async (e) => {
    e.preventDefault();
    try {
      await opsService.respondToRequest(selected._id, { status, adminResponse });
      addToast('Request updated and requester notified.', 'success');
      setSelected(null);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'ticketNumber', label: 'Ticket', render: (r) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{r.ticketNumber}</span> },
    { key: 'requester', label: 'Requester', render: (r) => <div><strong>{r.requester?.name}</strong><div className="form-hint">{r.employee?.employeeId || r.requester?.role}</div></div> },
    { key: 'subject', label: 'Subject', render: (r) => <div><strong>{r.subject}</strong><div className="form-hint">{r.category} · {r.priority}</div></div> },
    { key: 'status', label: 'Status', render: (r) => <span className={getStatusBadgeClass(r.status)}>{r.status.replace('_', ' ')}</span> },
    { key: 'createdAt', label: 'Submitted', render: (r) => formatDate(r.createdAt, true) },
    {
      key: 'actions',
      label: 'Action',
      render: (r) => (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSelected(r); setStatus(r.status); setAdminResponse(r.adminResponse || ''); }}>
          <MessageSquare size={14} /> Review
        </button>
      ),
    },
  ];

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Employee Requests</h1>
            <p className="page-description">Review and respond to employee leave, access, equipment, and operational requests.</p>
          </div>
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search ticket, requester, subject..."
          filters={[
            {
              id: 'status',
              label: 'Request status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 165,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'in_review', label: 'In Review' },
                { value: 'approved', label: 'Approved' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'resolved', label: 'Resolved' },
              ],
            },
          ]}
          countLabel={`${filteredRequests.length} request${filteredRequests.length === 1 ? '' : 's'}`}
        />

        {loading ? <Loader label="Loading requests..." /> : <DataTable columns={columns} data={filteredRequests} emptyTitle="No requests found" />}
      </div>

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title={`Request ${selected?.ticketNumber || ''}`}>
        {selected && (
          <form onSubmit={handleRespond} className="form-grid form-grid-1">
            <div className="activity-item" style={{ flexDirection: 'column', gap: 6 }}>
              <strong>{selected.subject}</strong>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{selected.description}</p>
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="pending">Pending</option>
                <option value="in_review">In Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Administrator Response</label>
              <textarea className="form-control" value={adminResponse} onChange={(e) => setAdminResponse(e.target.value)} placeholder="Write your decision or response..." />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Response</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
