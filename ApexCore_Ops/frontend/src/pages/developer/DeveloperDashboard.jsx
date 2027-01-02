import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Code2, FolderKanban, Activity, Clock, FileText, User, AlertCircle } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function DeveloperDashboard() {
  const { user, employee } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await employeeService.getDashboardStats();
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load Developer workspace.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader label="Loading Developer Dashboard..." />;

  const m = data?.metrics || {};
  const tasks = data?.myTasks || [];
  const devTasks = tasks.filter((t) => t.category === 'development' || t.category === 'general');
  const projects = data?.myProjects || [];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Engineering Workspace · {employee?.employeeId || 'DEVELOPER'}</div>
          <h1 className="welcome-title">Welcome back, {user?.name}</h1>
          <p className="welcome-sub">
            Review assigned engineering tasks, monitor sprint progress, inspect active repositories, and log daily attendance.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/my-tasks?category=development" className="btn btn-primary"><Code2 size={16} /> Dev Tasks</Link>
          <Link to="/employee/projects" className="btn btn-secondary"><FolderKanban size={16} /> Projects</Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Open Dev Tasks</div>
            <div className="kpi-value">{m.myTasksActive ?? 0}</div>
            <div className="kpi-hint">{m.myTasksTotal ?? 0} total assigned</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Code2 size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Projects</div>
            <div className="kpi-value">{m.myProjects ?? 0}</div>
            <div className="kpi-hint">Linked codebases &amp; docs</div>
          </div>
          <div className="kpi-icon kpi-purple"><FolderKanban size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Completed Tasks</div>
            <div className="kpi-value">{m.myTasksCompleted ?? 0}</div>
            <div className="kpi-hint">{m.myTasksSubmitted ?? 0} awaiting review</div>
          </div>
          <div className="kpi-icon kpi-green"><Activity size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Attendance (14d)</div>
            <div className="kpi-value">{m.presentDaysRecent ?? 0}</div>
            <div className="kpi-hint">{data?.todayAttendance?.checkInAt ? 'Checked in today' : 'Not checked in yet'}</div>
          </div>
          <div className="kpi-icon kpi-blue"><Clock size={20} /></div>
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Code2 size={18} color="#ffffff" /> Assigned Development Tasks</div>
            <Link to="/my-tasks?category=development" className="btn btn-ghost btn-sm">Track Progress</Link>
          </div>
          <div className="activity-list">
            {devTasks.length === 0 ? (
              <div className="form-hint">No engineering tasks assigned yet.</div>
            ) : devTasks.slice(0, 6).map((t) => (
              <div key={t._id} className="activity-item" style={{ flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ fontWeight: 600 }}>{t.title}</span>
                  <span className={getStatusBadgeClass(t.status)}>{t.status.replace('_', ' ')}</span>
                </div>
                <div className="form-hint">{t.project?.name || 'General'} · Due {formatDate(t.dueDate)} · {t.progress}% complete</div>
                <div className="progress-track"><div className="progress-fill" style={{ width: `${t.progress || 0}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><FolderKanban size={18} color="#e5e5e5" /> Technical Projects</div>
          </div>
          <div className="activity-list">
            {projects.length === 0 ? (
              <div className="form-hint">No projects assigned yet.</div>
            ) : projects.slice(0, 4).map((p) => (
              <div key={p._id} className="activity-item" style={{ flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <strong>{p.name}</strong>
                  <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                </div>
                <div style={{ display: 'flex', gap: 10, fontSize: '0.78rem' }}>
                  {p.githubUrl && <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>GitHub</a>}
                  {p.projectUrl && <a href={p.projectUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>Live URL</a>}
                </div>
              </div>
            ))}
          </div>
          <div className="quick-actions-grid" style={{ marginTop: 14 }}>
            <Link to="/my-tasks?status=in_progress" className="quick-action-tile"><Activity size={15} color="#ffffff" /> In Progress</Link>
            <Link to="/my-attendance" className="quick-action-tile"><Clock size={15} color="#e5e5e5" /> Attendance</Link>
            <Link to="/employee/policies" className="quick-action-tile"><FileText size={15} color="#d4d4d4" /> Policies</Link>
            <Link to="/profile" className="quick-action-tile"><User size={15} color="#ffffff" /> My Profile</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
