import { useState, useEffect, useMemo } from 'react';
import { FolderKanban, Download, FileText, Plus, Github, ExternalLink, Code2, AlertCircle } from 'lucide-react';
import { projectService } from '../../services/projectService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, formatBytes, getStatusBadgeClass } from '../../utils/formatters';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

const INITIAL_FORM = {
  name: '',
  projectRole: '',
  purpose: '',
  technologies: '',
  description: '',
  githubUrl: '',
  projectUrl: '',
  status: 'active',
};

export default function MyProjects() {
  const { addToast } = useNotifications();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const load = () => {
    setLoading(true);
    setLoadError('');
    projectService
      .list()
      .then(setProjects)
      .catch((err) => {
        const msg = getApiErrorMessage(err);
        setLoadError(msg);
        addToast(msg, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.name, p.code, p.projectRole, p.purpose, p.description, ...(p.technologies || [])]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [projects, search, statusFilter]);

  const handleDownloadDoc = async (projId, doc) => {
    try {
      await projectService.downloadDocument(projId, doc._id, doc.originalName);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to download document.'), 'error');
    }
  };

  const openProject = async (id) => {
    try {
      setDetail(await projectService.getById(id));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await projectService.createMine({
        name: form.name,
        projectRole: form.projectRole,
        purpose: form.purpose,
        technologies: form.technologies
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        description: form.description,
        githubUrl: form.githubUrl,
        projectUrl: form.projectUrl,
        status: form.status,
      });
      addToast(res.message || 'Project added.', 'success');
      setForm(INITIAL_FORM);
      setCreateOpen(false);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Projects</h1>
          <p className="page-description">Add your projects or view projects assigned to you or your primary team, including protected documents.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setForm(INITIAL_FORM); setCreateOpen(true); }}>
          <Plus size={16} /> Add Project
        </button>
      </div>

      {loadError && (
        <div className="alert alert-error" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {loadError}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      {!loading && projects.length > 0 && (
        <div className="glass-card" style={{ marginBottom: 18, paddingBottom: 4 }}>
          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search name, role, technology..."
            filters={[
              {
                id: 'status',
                label: 'Project status',
                value: statusFilter,
                onChange: setStatusFilter,
                width: 165,
                options: [
                  { value: '', label: 'All Statuses' },
                  { value: 'planning', label: 'Planning' },
                  { value: 'active', label: 'Active' },
                  { value: 'on_hold', label: 'On Hold' },
                  { value: 'completed', label: 'Completed' },
                ],
              },
            ]}
            countLabel={`${filteredProjects.length} project${filteredProjects.length === 1 ? '' : 's'}`}
          />
        </div>
      )}

      {loading ? (
        <Loader label="Loading your projects..." />
      ) : loadError && projects.length === 0 ? (
        <div className="glass-card empty-state">
          <AlertCircle size={36} color="#ffffff" opacity={0.75} />
          <div style={{ fontWeight: 600 }}>Could not load projects</div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Try Again</button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="glass-card empty-state">
          <FolderKanban size={38} opacity={0.4} />
          <div style={{ fontWeight: 600 }}>{projects.length === 0 ? 'No projects added or assigned yet' : 'No projects match your filters'}</div>
          {projects.length === 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreateOpen(true)}>
              <Plus size={14} /> Add Your First Project
            </button>
          )}
        </div>
      ) : (
        <div className="grid-2">
          {filteredProjects.map((p) => (
            <div key={p._id} className="glass-card">
              <div className="card-header">
                <div>
                  <div className="card-title"><FolderKanban size={18} color="#ffffff" /> {p.name}</div>
                  <div className="card-subtitle mono">
                    {p.code}{p.projectRole ? ` · Role: ${p.projectRole}` : ''}{p.dueDate ? ` · Due ${formatDate(p.dueDate)}` : ''}
                  </div>
                </div>
                <span className={getStatusBadgeClass(p.status)}>{p.status.replace('_', ' ')}</span>
              </div>

              {p.purpose && (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', marginBottom: 8 }}>
                  <strong style={{ color: 'var(--accent-cyan)' }}>Purpose:</strong> {p.purpose}
                </div>
              )}

              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 12 }}>
                {p.description || 'No description provided.'}
              </p>

              {(p.technologies || []).length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {p.technologies.map((tech, idx) => (
                    <span key={idx} className="badge badge-info" style={{ textTransform: 'none' }}>
                      <Code2 size={11} /> {tech}
                    </span>
                  ))}
                </div>
              )}

              <div className="progress-track" style={{ marginBottom: 6 }}>
                <div className="progress-fill" style={{ width: `${p.progress || 0}%` }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {p.githubUrl && (
                    <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                      <Github size={14} /> GitHub
                    </a>
                  )}
                  {p.projectUrl && (
                    <a href={p.projectUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                      <ExternalLink size={14} /> Live URL
                    </a>
                  )}
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openProject(p._id)}>
                  <FileText size={14} /> View &amp; Docs
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Project Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Project"
        size="lg"
        icon={<FolderKanban size={18} color="#ffffff" />}
      >
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="mp-name">Project Name *</label>
            <input
              id="mp-name"
              className="form-control"
              required
              placeholder="Records Portal Redesign"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="mp-role">Role *</label>
            <input
              id="mp-role"
              className="form-control"
              required
              placeholder="Developer, Designer, Lead..."
              value={form.projectRole}
              onChange={(e) => setForm({ ...form, projectRole: e.target.value })}
            />
          </div>
          <div className="form-group span-2">
            <label className="form-label" htmlFor="mp-purpose">Purpose *</label>
            <input
              id="mp-purpose"
              className="form-control"
              required
              placeholder="Briefly explain what problem this project solves"
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="mp-tech">Technologies *</label>
            <input
              id="mp-tech"
              className="form-control"
              required
              placeholder="React, Node.js, MongoDB"
              value={form.technologies}
              onChange={(e) => setForm({ ...form, technologies: e.target.value })}
            />
            <span className="form-hint">Separate multiple technologies with commas.</span>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="mp-status">Status</label>
            <select
              id="mp-status"
              className="form-control"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="form-group span-2">
            <label className="form-label" htmlFor="mp-desc">Description *</label>
            <textarea
              id="mp-desc"
              className="form-control"
              rows={3}
              required
              placeholder="Describe the project scope, features, and deliverables..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="mp-github">GitHub URL</label>
            <input
              id="mp-github"
              type="url"
              className="form-control"
              placeholder="https://github.com/org/repo"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="mp-url">Project URL</label>
            <input
              id="mp-url"
              type="url"
              className="form-control"
              placeholder="https://your-project.example.com"
              value={form.projectUrl}
              onChange={(e) => setForm({ ...form, projectUrl: e.target.value })}
            />
          </div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={16} /> {saving ? 'Saving...' : 'Add Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Detail Modal */}
      <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={`${detail?.project?.name || ''} Details`} size="lg">
        {detail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid">
              <div><div className="form-hint">Project Code</div><strong className="mono">{detail.project.code}</strong></div>
              <div><div className="form-hint">Role</div><strong>{detail.project.projectRole || '—'}</strong></div>
              <div className="form-group span-2"><div className="form-hint">Purpose</div><div>{detail.project.purpose || '—'}</div></div>
            </div>

            <div>
              <div className="form-hint" style={{ marginBottom: 4 }}>Description</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{detail.project.description || '—'}</p>
            </div>

            {(detail.project.technologies || []).length > 0 && (
              <div>
                <div className="form-hint" style={{ marginBottom: 6 }}>Technologies</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {detail.project.technologies.map((tech, idx) => (
                    <span key={idx} className="badge badge-info" style={{ textTransform: 'none' }}>{tech}</span>
                  ))}
                </div>
              </div>
            )}

            {(detail.project.githubUrl || detail.project.projectUrl) && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {detail.project.githubUrl && (
                  <a href={detail.project.githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                    <Github size={14} /> Open GitHub Repository
                  </a>
                )}
                {detail.project.projectUrl && (
                  <a href={detail.project.projectUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                    <ExternalLink size={14} /> Open Live Project
                  </a>
                )}
              </div>
            )}

            <div style={{ fontWeight: 700, paddingTop: 6 }}>Protected Project Documents</div>
            {(detail.project.documents || []).length === 0 ? (
              <div className="form-hint">No documents attached to this project.</div>
            ) : (
              <div className="activity-list">
                {detail.project.documents.map((doc) => (
                  <div key={doc._id} className="activity-item">
                    <div>
                      <div style={{ fontWeight: 600 }}>{doc.originalName}</div>
                      <div className="form-hint">{formatBytes(doc.sizeBytes)} · {formatDate(doc.uploadedAt)}</div>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleDownloadDoc(detail.project._id, doc)}>
                      <Download size={14} /> Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
