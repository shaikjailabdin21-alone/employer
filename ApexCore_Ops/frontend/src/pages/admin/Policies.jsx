import { useState, useEffect, useMemo } from 'react';
import { Plus, FileText, Edit3, Users } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function Policies() {
  const { addToast } = useNotifications();
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', code: '', category: 'hr', summary: '', content: '', status: 'published', requiresAcknowledgement: true, changeNote: '' });
  const [ackView, setAckView] = useState(null);
  const stepUp = useStepUpAction(addToast);

  const load = async () => {
    setLoading(true);
    try {
      setPolicies(await opsService.listPolicies());
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredPolicies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return policies.filter((p) => {
      if (categoryFilter && p.category !== categoryFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.title, p.code, p.category, p.summary]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [policies, search, categoryFilter, statusFilter]);

  const executeSave = async (stepUpAuth) => {
    const res = editing
      ? await opsService.updatePolicy(editing._id, form, stepUpAuth)
      : await opsService.createPolicy(form, stepUpAuth);
    addToast(res.message, 'success');
    setModalOpen(false);
    setEditing(null);
    load();
  };

  const viewAcks = async (policyId) => {
    try {
      setAckView(await opsService.getPolicyAcknowledgements(policyId));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'code', label: 'Code', render: (p) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{p.code}</span> },
    { key: 'title', label: 'Title', render: (p) => <div><strong>{p.title}</strong><div className="form-hint">{p.category}</div></div> },
    { key: 'version', label: 'Version', render: (p) => <span className="badge badge-purple">v{p.version}</span> },
    { key: 'currentVersionAckCount', label: 'Acknowledgements (Current Ver.)' },
    { key: 'status', label: 'Status', render: (p) => <span className={getStatusBadgeClass(p.status)}>{p.status}</span> },
    { key: 'updatedAt', label: 'Updated', render: (p) => formatDate(p.updatedAt) },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => viewAcks(p._id)}><Users size={14} /> Acks</button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setEditing(p);
              setForm({
                title: p.title, code: p.code, category: p.category, summary: p.summary || '',
                content: p.content, status: p.status, requiresAcknowledgement: p.requiresAcknowledgement, changeNote: '',
              });
              setModalOpen(true);
            }}
          >
            <Edit3 size={14} /> Edit
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Terms &amp; Policies</h1>
          <p className="page-description">Publish versioned company policies. Material updates bump version and reset active employee acknowledgements.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setEditing(null); setForm({ title: '', code: '', category: 'hr', summary: '', content: '', status: 'published', requiresAcknowledgement: true, changeNote: '' }); setModalOpen(true); }}>
          <Plus size={16} /> Publish Policy
        </button>
      </div>

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search policy title, code, summary..."
          filters={[
            {
              id: 'category',
              label: 'Policy category',
              value: categoryFilter,
              onChange: setCategoryFilter,
              width: 170,
              options: [
                { value: '', label: 'All Categories' },
                { value: 'hr', label: 'HR' },
                { value: 'security', label: 'Security' },
                { value: 'conduct', label: 'Conduct' },
                { value: 'operations', label: 'Operations' },
                { value: 'compliance', label: 'Compliance' },
                { value: 'general', label: 'General' },
              ],
            },
            {
              id: 'status',
              label: 'Policy status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 160,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
                { value: 'archived', label: 'Archived' },
              ],
            },
          ]}
          countLabel={`${filteredPolicies.length} polic${filteredPolicies.length === 1 ? 'y' : 'ies'}`}
        />

        {loading ? <Loader label="Loading policies..." /> : <DataTable columns={columns} data={filteredPolicies} emptyTitle="No policies found" />}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Update Policy (${editing.code} · v${editing.version})` : 'Publish New Policy'} size="lg" icon={<FileText size={18} color="#22d3ee" />}>
        {editing && editing.status === 'published' && (
          <div className="alert alert-warning">
            Updating title or content increments the version to <strong>v{editing.version + 1}</strong> and resets active acknowledgement compliance while preserving prior history.
          </div>
        )}
        <form className="form-grid" onSubmit={(e) => { e.preventDefault(); stepUp.requestStepUp(executeSave, 'publish or update a company policy'); }}>
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Code *</label><input className="form-control mono" required disabled={Boolean(editing)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="hr">HR</option><option value="security">Security</option><option value="conduct">Conduct</option><option value="operations">Operations</option><option value="compliance">Compliance</option><option value="general">General</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
            </select>
          </div>
          <div className="form-group span-2"><label className="form-label">Summary</label><input className="form-control" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
          <div className="form-group span-2"><label className="form-label">Policy Content *</label><textarea className="form-control" rows={7} required value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
          {editing && (
            <div className="form-group span-2"><label className="form-label">Version Change Note</label><input className="form-control" value={form.changeNote} onChange={(e) => setForm({ ...form, changeNote: e.target.value })} placeholder="Summarize what changed..." /></div>
          )}
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save with Step-up</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(ackView)} onClose={() => setAckView(null)} title={`Acknowledgements: ${ackView?.policy?.title || ''}`}>
        {(ackView?.acknowledgements || []).length === 0 ? (
          <div className="form-hint">No acknowledgements recorded yet.</div>
        ) : (
          <div className="activity-list">
            {ackView.acknowledgements.map((a) => (
              <div key={a._id} className="activity-item">
                <div>
                  <strong>{a.user?.name || 'User'}</strong> <span className="form-hint">({a.employee?.employeeId || a.user?.email})</span>
                  <div className="form-hint">{formatDate(a.acknowledgedAt, true)}</div>
                </div>
                <span className={`badge ${a.policyVersion === ackView.policy.version ? 'badge-success' : 'badge-neutral'}`}>
                  v{a.policyVersion}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <StepUpModal
        isOpen={stepUp.isOpen}
        onClose={stepUp.closeStepUp}
        onVerified={stepUp.handleVerified}
        actionLabel={stepUp.actionLabel}
      />
    </div>
  );
}
