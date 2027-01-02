import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckSquare, Plus, Trash2, Edit3, AlertCircle } from 'lucide-react';
import { taskService } from '../../services/taskService';
import { employeeService } from '../../services/employeeService';
import { projectService } from '../../services/projectService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate, getStatusBadgeClass, userHasPermission } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

const EMPTY_TASK = {
  title: '',
  description: '',
  category: 'general',
  priority: 'medium',
  assignedToEmployeeId: '',
  projectId: '',
  dueDate: '',
};

export default function TasksPage({ mode = 'self' }) {
  const { user } = useAuth();
  const { addToast } = useNotifications();
  const [searchParams] = useSearchParams();
  const isManageView = mode === 'manage';
  const canManage = isManageView && userHasPermission(user, 'tasks:manage');

  const initialCategory = searchParams.get('category') || '';
  const initialStatus = searchParams.get('status') || '';

  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [statusFilter, setStatusFilter] = useState(initialStatus);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_TASK);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCategoryFilter(searchParams.get('category') || '');
    setStatusFilter(searchParams.get('status') || '');
  }, [searchParams]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      if (isManageView) {
        const [tList, eList, pList] = await Promise.all([
          taskService.list(),
          canManage ? employeeService.list({ view: 'current' }) : Promise.resolve([]),
          canManage ? projectService.list() : Promise.resolve([]),
        ]);
        setTasks(tList);
        setEmployees(eList);
        setProjects(pList);
      } else {
        const tList = await taskService.getMy();
        setTasks(tList);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load tasks.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManageView]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (statusFilter && t.status !== statusFilter) return false;
      return true;
    });
  }, [tasks, categoryFilter, statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await taskService.create({
        ...createForm,
        projectId: createForm.projectId || null,
        dueDate: createForm.dueDate || null,
      });
      addToast('Task assigned and employee notified.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_TASK);
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await taskService.update(editing._id, {
        status: editing.status,
        progress: Number(editing.progress),
        submissionUrl: editing.submissionUrl || '',
        submissionNotes: editing.submissionNotes || '',
        ...(canManage
          ? {
              title: editing.title,
              category: editing.category,
              priority: editing.priority,
            }
          : {}),
      });
      addToast('Task updated.', 'success');
      setEditing(null);
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (taskId) => {
    try {
      await taskService.remove(taskId);
      addToast('Task removed.', 'success');
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'title', label: 'Task', render: (t) => <div><div style={{ fontWeight: 600 }}>{t.title}</div><div className="form-hint">{t.project?.name || 'General'} · {t.category}</div></div> },
    ...(isManageView ? [{ key: 'assignedTo', label: 'Assignee', render: (t) => <span>{t.assignedTo?.fullName || '—'} <span className="form-hint mono">({t.assignedTo?.employeeId || '—'})</span></span> }] : []),
    { key: 'priority', label: 'Priority', render: (t) => <span className={getStatusBadgeClass(t.priority)}>{t.priority}</span> },
    { key: 'status', label: 'Status', render: (t) => <span className={getStatusBadgeClass(t.status)}>{t.status.replace('_', ' ')}</span> },
    { key: 'progress', label: 'Progress', render: (t) => <div style={{ minWidth: 90 }}><div className="progress-track"><div className="progress-fill" style={{ width: `${t.progress || 0}%` }} /></div><div className="form-hint">{t.progress || 0}%</div></div> },
    { key: 'dueDate', label: 'Due', render: (t) => formatDate(t.dueDate) },
    {
      key: 'actions',
      label: 'Actions',
      render: (t) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing({ ...t })}>
            <Edit3 size={14} /> Update
          </button>
          {canManage && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(t._id)} aria-label="Delete task">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isManageView ? 'Task Monitoring & Assignment' : 'My Tasks & Submissions'}</h1>
          <p className="page-description">
            {isManageView
              ? 'Assign tasks, track operational execution, and review submitted work.'
              : 'Update progress, share submission links, and complete assigned duties.'}
          </p>
        </div>
        {canManage && (
          <button type="button" className="btn btn-primary" onClick={() => { setCreateForm(EMPTY_TASK); setCreateOpen(true); }}>
            <Plus size={16} /> Assign Task
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="glass-card">
        <div className="toolbar">
          <div className="toolbar-group">
            <select className="form-control" style={{ width: 160 }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">All Categories</option>
              <option value="general">General</option>
              <option value="design">Design</option>
              <option value="development">Development</option>
              <option value="operations">Operations</option>
              <option value="support">Support</option>
              <option value="duty">Duty</option>
            </select>
            <select className="form-control" style={{ width: 160 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="submitted">Submitted</option>
              <option value="completed">Completed</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>
          <span className="form-hint">{filteredTasks.length} task(s)</span>
        </div>

        {loading ? <Loader label="Loading tasks..." /> : <DataTable columns={columns} data={filteredTasks} emptyTitle="No tasks found" />}
      </div>

      {/* Create Task Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Assign New Task" icon={<CheckSquare size={18} color="#ffffff" />}>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group span-2"><label className="form-label">Title *</label><input className="form-control" required value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Assign To *</label>
            <select className="form-control" required value={createForm.assignedToEmployeeId} onChange={(e) => setCreateForm({ ...createForm, assignedToEmployeeId: e.target.value })}>
              <option value="">Select employee...</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeId})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-control" value={createForm.category} onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}>
              <option value="general">General</option>
              <option value="design">Design</option>
              <option value="development">Development</option>
              <option value="operations">Operations</option>
              <option value="support">Support</option>
              <option value="duty">Duty</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select className="form-control" value={createForm.priority} onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="form-group"><label className="form-label">Due Date</label><input type="date" className="form-control" value={createForm.dueDate} onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })} /></div>
          <div className="form-group span-2">
            <label className="form-label">Project (optional)</label>
            <select className="form-control" value={createForm.projectId} onChange={(e) => setCreateForm({ ...createForm, projectId: e.target.value })}>
              <option value="">None</option>
              {projects.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.code})</option>)}
            </select>
          </div>
          <div className="form-group span-2"><label className="form-label">Description</label><textarea className="form-control" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} /></div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Assigning...' : 'Assign Task'}</button>
          </div>
        </form>
      </Modal>

      {/* Update Task / Submit Work Modal */}
      <Modal isOpen={Boolean(editing)} onClose={() => setEditing(null)} title={`Update Task: ${editing?.title || ''}`} icon={<Edit3 size={18} color="#ffffff" />}>
        {editing && (
          <form onSubmit={handleUpdate} className="form-grid">
            {canManage && (
              <div className="form-group span-2">
                <label className="form-label">Title</label>
                <input className="form-control" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="submitted">Submitted</option>
                <option value="completed">Completed</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Progress ({editing.progress || 0}%)</label>
              <input type="range" min={0} max={100} value={editing.progress || 0} onChange={(e) => setEditing({ ...editing, progress: Number(e.target.value) })} />
            </div>
            <div className="form-group span-2">
              <label className="form-label">Submission / PR / Design URL (optional)</label>
              <input type="url" className="form-control" placeholder="https://..." value={editing.submissionUrl || ''} onChange={(e) => setEditing({ ...editing, submissionUrl: e.target.value })} />
            </div>
            <div className="form-group span-2">
              <label className="form-label">Notes / Update</label>
              <textarea className="form-control" rows={3} value={editing.submissionNotes || ''} onChange={(e) => setEditing({ ...editing, submissionNotes: e.target.value })} />
            </div>
            <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save Update'}</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
