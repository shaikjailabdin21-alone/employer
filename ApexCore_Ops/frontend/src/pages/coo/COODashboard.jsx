import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, Building2, CheckSquare, Clock, BarChart3, Network, FolderKanban, AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function COODashboard() {
  const { user } = useAuth();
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
      setError(getApiErrorMessage(err, 'Unable to load Operations Overview.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader label="Loading Operations Overview..." />;

  const m = data?.metrics || {};
  const taskChart = data?.charts?.taskStatuses || [];
  const deptChart = data?.charts?.departmentDistribution || [];
  const recentTasks = data?.recentTasks || [];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Chief Operating Officer · FULLNESS LABS RECORDS</div>
          <h1 className="welcome-title">Operations Overview, {user?.name}</h1>
          <p className="welcome-sub">
            Monitor active tasks, department execution, daily attendance, teams, and operational reporting in real time.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/admin/tasks" className="btn btn-primary"><CheckSquare size={16} /> Task Monitoring</Link>
          <Link to="/admin/reports?view=operations" className="btn btn-secondary"><BarChart3 size={16} /> Operational Reports</Link>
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
            <div className="kpi-label">Active Employees</div>
            <div className="kpi-value">{m.activeEmployees ?? 0}</div>
            <div className="kpi-hint">{m.teamsCount ?? 0} active teams</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Users size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Present Today</div>
            <div className="kpi-value">{m.todayAttendancePresent ?? 0}</div>
            <div className="kpi-hint">Checked in / marked active</div>
          </div>
          <div className="kpi-icon kpi-green"><Clock size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Tasks</div>
            <div className="kpi-value">{m.inProgressTasks ?? 0}</div>
            <div className="kpi-hint">{m.totalTasks ?? 0} total tracked</div>
          </div>
          <div className="kpi-icon kpi-purple"><CheckSquare size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Completed Tasks</div>
            <div className="kpi-value">{m.completedTasks ?? 0}</div>
            <div className="kpi-hint">{m.taskCompletionRate ?? 0}% completion rate</div>
          </div>
          <div className="kpi-icon kpi-blue"><FolderKanban size={20} /></div>
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><CheckSquare size={18} color="#ffffff" /> Task Status Distribution</div>
            <Link to="/admin/tasks" className="btn btn-ghost btn-sm">Manage Tasks</Link>
          </div>
          {taskChart.length === 0 ? (
            <div className="empty-state">No operational tasks assigned yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={taskChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                <XAxis dataKey="name" stroke="#a3a3a3" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#a3a3a3" fontSize={12} />
                <Tooltip contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }} />
                <Bar dataKey="value" fill="#ffffff" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Building2 size={18} color="#e5e5e5" /> Department Activities</div>
            <Link to="/admin/departments" className="btn btn-ghost btn-sm">Departments</Link>
          </div>
          {deptChart.length === 0 ? (
            <div className="empty-state">No department data available.</div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={deptChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                <XAxis dataKey="name" stroke="#a3a3a3" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#a3a3a3" fontSize={12} />
                <Tooltip contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }} />
                <Bar dataKey="count" fill="#d4d4d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><CheckSquare size={18} color="#ffffff" /> Recent Operational Tasks</div>
            <Link to="/admin/tasks" className="btn btn-ghost btn-sm">Open All</Link>
          </div>
          <div className="activity-list">
            {recentTasks.length === 0 ? (
              <div className="form-hint">No tasks created yet. Open Task Monitoring to assign work.</div>
            ) : recentTasks.map((t) => (
              <div key={t._id} className="activity-item">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.title}</div>
                  <div className="form-hint">
                    {t.assignedTo?.fullName || 'Unassigned'} · {t.category} · Due {formatDate(t.dueDate)}
                  </div>
                </div>
                <span className={getStatusBadgeClass(t.status)}>{t.status.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Network size={18} color="#e5e5e5" /> Operations Quick Actions</div>
          </div>
          <div className="quick-actions-grid">
            <Link to="/admin/employees" className="quick-action-tile"><Users size={16} color="#ffffff" /> Employees</Link>
            <Link to="/admin/departments" className="quick-action-tile"><Building2 size={16} color="#e5e5e5" /> Departments</Link>
            <Link to="/admin/tasks" className="quick-action-tile"><CheckSquare size={16} color="#ffffff" /> Assign Tasks</Link>
            <Link to="/admin/attendance" className="quick-action-tile"><Clock size={16} color="#d4d4d4" /> Attendance</Link>
            <Link to="/admin/projects" className="quick-action-tile"><FolderKanban size={16} color="#e5e5e5" /> Projects</Link>
            <Link to="/admin/reports?view=operations" className="quick-action-tile"><BarChart3 size={16} color="#ffffff" /> Reports</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
