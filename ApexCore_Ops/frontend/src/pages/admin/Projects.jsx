import { useState, useEffect, useMemo } from 'react';
import { Plus, FolderKanban, Upload, Download, Trash2, Users, Eye, UserPlus } from 'lucide-react';
import { projectService } from '../../services/projectService';
import { employeeService } from '../../services/employeeService';
import { teamService } from '../../services/teamService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, formatBytes, getStatusBadgeClass } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function Projects() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();

  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', description: '', status: 'planning', priority: 'medium', progress: 0, dueDate: '', teamIds: [], ownerIds: [] });

  const [detail, setDetail] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadDesc, setUploadDesc] = useState('');
  const [newMemberId, setNewMemberId] = useState('');
  const stepUp = useStepUpAction(addToast);

  const load = async () => {
    setLoading(true);
    try {
      const [projs, tms, emps] = await Promise.all([
        projectService.list(),
        teamService.list(),
        employeeService.list({ view: 'current' }),
      ]);
      setProjects(projs);
      setTeams(tms);
      setEmployees(emps);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openDetail = async (projId) => {
    try {
      const data = await projectService.getById(projId);
      setDetail(data);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await projectService.create(form);
      addToast('Project created and assigned members notified.', 'success');
      setCreateOpen(false);
      setForm({ name: '', code: '', description: '', status: 'planning', priority: 'medium', progress: 0, dueDate: '', teamIds: [], ownerIds: [] });
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleUpdateMeta = async (patch) => {
    try {
      await projectService.update(detail.project._id, patch);
      addToast('Project updated.', 'success');
      openDetail(detail.project._id);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    try {
      await projectService.addMember(detail.project._id, newMemberId, 'member');
      addToast('Member added and notified.', 'success');
      setNewMemberId('');
      openDetail(detail.project._id);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;
    try {
      await projectService.uploadDocument(detail.project._id, uploadFile, uploadDesc);
      addToast('Protected document uploaded.', 'success');
      setUploadFile(null);
      setUploadDesc('');
      openDetail(detail.project._id);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.name, p.code, p.description, p.projectRole, p.purpose, ...(p.technologies || [])]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [projects, search, statusFilter]);

  const handleRemoveMember = async (empId) => {
    try {
      await projectService.removeMember(detail.project._id, empId, 'removed');
      addToast('Member removed from project. History preserved.', 'success');
      openDetail(detail.project._id);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to remove project member.'), 'error');
    }
  };

  const handleDownloadDoc = async (doc) => {
    try {
      await projectService.downloadDocument(detail.project._id, doc._id, doc.originalName);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to download document.'), 'error');
    }
  };

  const handleDeleteDoc = (docId) => {
    stepUp.requestStepUp(async (stepUpAuth) => {
      await projectService.deleteDocument(detail.project._id, docId, stepUpAuth);
      addToast('Document removed.', 'success');
      openDetail(detail.project._id);
    }, 'delete a protected project document');
  };

  const columns = [
    { key: 'code', label: 'Code', render: (p) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{p.code}</span> },
    { key: 'name', label: 'Project', render: (p) => <strong>{p.name}</strong> },
    { key: 'status', label: 'Status', render: (p) => <span className={getStatusBadgeClass(p.status)}>{p.status.replace('_', ' ')}</span> },
    { key: 'priority', label: 'Priority', render: (p) => <span className={getStatusBadgeClass(p.priority)}>{p.priority}</span> },
    {
      key: 'progress',
      label: 'Progress',
      render: (p) => (
        <div style={{ minWidth: 110 }}>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${p.progress || 0}%` }} /></div>
          <span className="form-hint">{p.progress || 0}%</span>
        </div>
      ),
    },
    { key: 'activeMemberCount', label: 'Members' },
    { key: 'dueDate', label: 'Due', render: (p) => formatDate(p.dueDate) },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetail(p._id)}>
          <Eye size={14} /> Open
        </button>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects &amp; Documents</h1>
          <p className="page-description">Coordinate project teams, preserve historical memberships, and protect confidential project documents.</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New Project
          </button>
        )}
      </div>

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search name, code, role, technology..."
          filters={[
            {
              id: 'status',
              label: 'Project status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 170,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'planning', label: 'Planning' },
                { value: 'active', label: 'Active' },
                { value: 'on_hold', label: 'On Hold' },
                { value: 'completed', label: 'Completed' },
                { value: 'archived', label: 'Archived' },
              ],
            },
          ]}
          countLabel={`${filteredProjects.length} project${filteredProjects.length === 1 ? '' : 's'}`}
        />

        {loading ? <Loader label="Loading projects..." /> : <DataTable columns={columns} data={filteredProjects} emptyTitle="No projects found" />}
      </div>

      {/* Create Project */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Project" size="lg">
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group"><label className="form-label">Project Name *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Project Code *</label><input className="form-control mono" required placeholder="PRJ-CORE" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="planning">Planning</option><option value="active">Active</option><option value="on_hold">On Hold</option><option value="completed">Completed</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select className="form-control" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
            </select>
          </div>
          <div className="form-group"><label className="form-label">Due Date</label><input type="date" className="form-control" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Initial Progress (%)</label><input type="number" min={0} max={100} className="form-control" value={form.progress} onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })} /></div>
          <div className="form-group">
            <label className="form-label">Assign Teams (Ctrl/Cmd multi-select)</label>
            <select multiple className="form-control" style={{ minHeight: 90 }} value={form.teamIds} onChange={(e) => setForm({ ...form, teamIds: Array.from(e.target.selectedOptions, (o) => o.value) })}>
              {teams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Project Owners</label>
            <select multiple className="form-control" style={{ minHeight: 90 }} value={form.ownerIds} onChange={(e) => setForm({ ...form, ownerIds: Array.from(e.target.selectedOptions, (o) => o.value) })}>
              {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.fullName} ({emp.employeeId})</option>)}
            </select>
          </div>
          <div className="form-group span-2"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Project</button>
          </div>
        </form>
      </Modal>

      {/* Project Detail & Protected Documents */}
      <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={`${detail?.project?.name || ''} (${detail?.project?.code || ''})`} size="lg" icon={<FolderKanban size={18} color="#22d3ee" />}>
        {detail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{detail.project.description || 'No description provided.'}</p>

            {(detail.project.projectRole || detail.project.purpose || detail.project.technologies?.length > 0 || detail.project.githubUrl || detail.project.projectUrl) && (
              <div className="activity-item" style={{ flexDirection: 'column', gap: 8 }}>
                {detail.project.projectRole && <div><span className="form-hint">Role: </span><strong>{detail.project.projectRole}</strong></div>}
                {detail.project.purpose && <div><span className="form-hint">Purpose: </span>{detail.project.purpose}</div>}
                {detail.project.technologies?.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {detail.project.technologies.map((tech, idx) => (
                      <span key={idx} className="badge badge-info" style={{ textTransform: 'none' }}>{tech}</span>
                    ))}
                  </div>
                )}
                {(detail.project.githubUrl || detail.project.projectUrl) && (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {detail.project.githubUrl && <a href={detail.project.githubUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-cyan)', fontSize: '0.84rem' }}>GitHub: {detail.project.githubUrl}</a>}
                    {detail.project.projectUrl && <a href={detail.project.projectUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#c084fc', fontSize: '0.84rem' }}>Live URL: {detail.project.projectUrl}</a>}
                  </div>
                )}
              </div>
            )}

            {isAdmin && (
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-control" value={detail.project.status} onChange={(e) => handleUpdateMeta({ status: e.target.value })}>
                    <option value="planning">Planning</option><option value="active">Active</option><option value="on_hold">On Hold</option><option value="completed">Completed</option><option value="archived">Archived</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Progress ({detail.project.progress}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={detail.project.progress}
                    onChange={(e) => setDetail({ ...detail, project: { ...detail.project, progress: Number(e.target.value) } })}
                    onMouseUp={(e) => handleUpdateMeta({ progress: Number(e.target.value) })}
                    onTouchEnd={(e) => handleUpdateMeta({ progress: Number(e.target.value) })}
                    onKeyUp={(e) => handleUpdateMeta({ progress: Number(e.target.value) })}
                  />
                </div>
              </div>
            )}

            <div>
              <div style={{ fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Users size={16} color="#22d3ee" /> Active Members ({detail.memberships.active.length})
              </div>
              <div className="activity-list">
                {detail.memberships.active.map((m) => (
                  <div key={m._id} className="activity-item">
                    <span>{m.employee?.fullName} <span className="form-hint">({m.employee?.employeeId} · {m.roleInProject})</span></span>
                    {isAdmin && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleRemoveMember(m.employee._id)}>
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {isAdmin && (
                <form onSubmit={handleAddMember} style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <select className="form-control" required value={newMemberId} onChange={(e) => setNewMemberId(e.target.value)}>
                    <option value="">Add active employee...</option>
                    {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeId})</option>)}
                  </select>
                  <button type="submit" className="btn btn-secondary"><UserPlus size={15} /> Add</button>
                </form>
              )}
              {detail.memberships.historical.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div className="form-hint" style={{ marginBottom: 4 }}>Historical Memberships Preserved: {detail.memberships.historical.length}</div>
                </div>
              )}
            </div>

            <div>
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Protected Project Documents</div>
              {(detail.project.documents || []).length === 0 ? (
                <div className="form-hint">No documents uploaded yet.</div>
              ) : (
                <div className="activity-list">
                  {detail.project.documents.map((doc) => (
                    <div key={doc._id} className="activity-item">
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{doc.originalName}</div>
                        <div className="form-hint">{formatBytes(doc.sizeBytes)} · Uploaded by {doc.uploadedByName} · {formatDate(doc.uploadedAt)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownloadDoc(doc)}>
                          <Download size={14} /> Download
                        </button>
                        {isAdmin && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteDoc(doc._id)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {isAdmin && (
                <form onSubmit={handleUpload} style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <input type="file" className="form-control" style={{ flex: 1 }} onChange={(e) => setUploadFile(e.target.files?.[0] || null)} required />
                  <input className="form-control" style={{ flex: 1 }} placeholder="Description (optional)" value={uploadDesc} onChange={(e) => setUploadDesc(e.target.value)} />
                  <button type="submit" className="btn btn-primary"><Upload size={15} /> Upload</button>
                </form>
              )}
            </div>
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
