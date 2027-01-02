import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Palette, FolderKanban, Send, MessageSquareLock, Clock, User, AlertCircle } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function DesignerDashboard() {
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
      setError(getApiErrorMessage(err, 'Unable to load Designer workspace.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader label="Loading Designer Dashboard..." />;

  const m = data?.metrics || {};
  const tasks = data?.myTasks || [];
  const designTasks = tasks.filter((t) => t.category === 'design' || t.category === 'general');
  const projects = data?.myProjects || [];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Design Studio · {employee?.employeeId || 'DESIGNER'}</div>
          <h1 className="welcome-title">Welcome back, {user?.name}</h1>
          <p className="welcome-sub">
            Track assigned design briefs, upload/link submissions, review projects, and stay connected with feedback.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/my-tasks?category=design" className="btn btn-primary"><Palette size={16} /> Design Tasks</Link>
          <Link to="/employee/projects" className="btn btn-secondary"><FolderKanban size={16} /> My Projects</Link>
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
            <div className="kpi-label">Active Design Tasks</div>
            <div className="kpi-value">{m.myTasksActive ?? 0}</div>
            <div className="kpi-hint">{m.myTasksTotal ?? 0} assigned overall</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Palette size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Design Submissions</div>
            <div className="kpi-value">{m.myTasksSubmitted ?? 0}</div>
            <div className="kpi-hint">Submitted for review</div>
          </div>
          <div className="kpi-icon kpi-purple"><Send size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Assigned Projects</div>
            <div className="kpi-value">{m.myProjects ?? 0}</div>
            <div className="kpi-hint">Active creative briefs</div>
          </div>
          <div className="kpi-icon kpi-green"><FolderKanban size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Completed Tasks</div>
            <div className="kpi-value">{m.myTasksCompleted ?? 0}</div>
            <div className="kpi-hint">{data?.todayAttendance?.checkInAt ? 'Checked in today' : 'Not checked in yet'}</div>
          </div>
          <div className="kpi-icon kpi-amber"><Clock size={20} /></div>
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Palette size={18} color="#ffffff" /> Assigned Design Tasks</div>
            <Link to="/my-tasks?category=design" className="btn btn-ghost btn-sm">Open Studio Queue</Link>
          </div>
          <div className="activity-list">
            {designTasks.length === 0 ? (
              <div className="form-hint">No design tasks assigned yet. Check back or review your projects.</div>
            ) : designTasks.slice(0, 6).map((t) => (
              <div key={t._id} className="activity-item">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.title}</div>
                  <div className="form-hint">{t.project?.name || 'General'} · Due {formatDate(t.dueDate)} · {t.progress}%</div>
                </div>
                <span className={getStatusBadgeClass(t.status)}>{t.status.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><FolderKanban size={18} color="#e5e5e5" /> Creative Projects</div>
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
                <div className="progress-track"><div className="progress-fill" style={{ width: `${p.progress || 0}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="quick-actions-grid" style={{ marginTop: 14 }}>
            <Link to="/my-tasks?status=submitted" className="quick-action-tile"><Send size={15} color="#ffffff" /> Submissions</Link>
            <Link to="/employee/feedback" className="quick-action-tile"><MessageSquareLock size={15} color="#e5e5e5" /> Feedback</Link>
            <Link to="/my-attendance" className="quick-action-tile"><Clock size={15} color="#d4d4d4" /> Attendance</Link>
            <Link to="/profile" className="quick-action-tile"><User size={15} color="#ffffff" /> My Profile</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
