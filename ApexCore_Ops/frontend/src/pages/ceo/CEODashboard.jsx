import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, Users, FolderKanban, Award, BarChart3, Briefcase,
  CheckSquare, TrendingUp, Clock, AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell,
} from 'recharts';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

const PIE_COLORS = ['#ffffff', '#d4d4d4', '#a3a3a3', '#737373', '#404040'];

export default function CEODashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [stats, leadList] = await Promise.all([
        employeeService.getDashboardStats(),
        employeeService.getLeadership(),
      ]);
      setData(stats);
      setLeaders(leadList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load Executive Overview.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader label="Loading Executive Overview..." />;

  const m = data?.metrics || {};
  const roleSummary = data?.roleSummary || [];
  const deptChart = data?.charts?.departmentDistribution || [];
  const projChart = data?.charts?.projectStatuses || [];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Chief Executive Officer · FULLNESS LABS RECORDS</div>
          <h1 className="welcome-title">Executive Overview, {user?.name}</h1>
          <p className="welcome-sub">
            Company-wide workforce, project completion velocity, department performance, and executive leadership visibility.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/admin/reports?view=executive" className="btn btn-primary"><BarChart3 size={16} /> Business Reports</Link>
          <Link to="/ceo/leadership" className="btn btn-secondary"><Briefcase size={16} /> Leadership</Link>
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
            <div className="kpi-label">Active Workforce</div>
            <div className="kpi-value">{m.activeEmployees ?? 0}</div>
            <div className="kpi-hint">{m.departmentsCount ?? 0} active departments</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Users size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Project Completion</div>
            <div className="kpi-value">{m.completionRate ?? 0}%</div>
            <div className="kpi-hint">{m.completedProjects ?? 0} of {m.totalProjects ?? 0} completed</div>
          </div>
          <div className="kpi-icon kpi-purple"><TrendingUp size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Task Completion</div>
            <div className="kpi-value">{m.taskCompletionRate ?? 0}%</div>
            <div className="kpi-hint">{m.completedTasks ?? 0} of {m.totalTasks ?? 0} tasks done</div>
          </div>
          <div className="kpi-icon kpi-green"><CheckSquare size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Present Today</div>
            <div className="kpi-value">{m.todayAttendancePresent ?? 0}</div>
            <div className="kpi-hint">{m.certificatesCount ?? 0} certificates on file</div>
          </div>
          <div className="kpi-icon kpi-amber"><Clock size={20} /></div>
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Building2 size={18} color="#ffffff" /> Department Headcount</div>
            <Link to="/admin/departments" className="btn btn-ghost btn-sm">View All</Link>
          </div>
          {deptChart.length === 0 ? (
            <div className="empty-state">No department data yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={deptChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                <XAxis dataKey="name" stroke="#a3a3a3" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#a3a3a3" fontSize={12} />
                <Tooltip contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }} />
                <Bar dataKey="count" fill="#ffffff" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><FolderKanban size={18} color="#e5e5e5" /> Portfolio Status Mix</div>
            <Link to="/admin/projects" className="btn btn-ghost btn-sm">Projects</Link>
          </div>
          {projChart.length === 0 ? (
            <div className="empty-state">No projects recorded yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={projChart} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={92} paddingAngle={3}>
                  {projChart.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Briefcase size={18} color="#ffffff" /> Role Output Summary</div>
            <Link to="/admin/employees" className="btn btn-ghost btn-sm">Employee Overview</Link>
          </div>
          <div className="table-wrapper">
            <table className="data-table" style={{ minWidth: 420 }}>
              <thead>
                <tr><th>Role / Designation</th><th>Members</th><th>Total Projects</th><th>Completed</th></tr>
              </thead>
              <tbody>
                {roleSummary.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No records yet.</td></tr>
                ) : roleSummary.map((r) => (
                  <tr key={r.role}>
                    <td style={{ fontWeight: 600 }}>{r.role}</td>
                    <td className="tabular">{r.members}</td>
                    <td className="tabular">{r.totalProjects}</td>
                    <td className="tabular">{r.completedProjects}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Users size={18} color="#e5e5e5" /> Leadership Team</div>
            <Link to="/ceo/leadership" className="btn btn-ghost btn-sm">Full Directory</Link>
          </div>
          <div className="activity-list">
            {leaders.slice(0, 6).map((l) => (
              <div key={l._id} className="activity-item">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{l.name}</div>
                  <div className="form-hint">{l.employee?.designation || l.roleLabel} · {l.employee?.department?.name || 'Executive'}</div>
                </div>
                <span className={getStatusBadgeClass(l.role)}>{l.roleLabel}</span>
              </div>
            ))}
            {leaders.length === 0 && <div className="form-hint">No active leadership accounts yet.</div>}
          </div>
        </div>
      </div>

      <div className="glass-card">
        <div className="card-header">
          <div className="card-title"><Award size={18} color="#e5e5e5" /> Quick Executive Actions</div>
        </div>
        <div className="quick-actions-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <Link to="/admin/employees" className="quick-action-tile"><Users size={16} color="#ffffff" /> Employee Overview</Link>
          <Link to="/admin/departments" className="quick-action-tile"><Building2 size={16} color="#e5e5e5" /> Departments</Link>
          <Link to="/ceo/leadership" className="quick-action-tile"><Briefcase size={16} color="#d4d4d4" /> Leadership Info</Link>
          <Link to="/admin/reports?view=executive" className="quick-action-tile"><BarChart3 size={16} color="#ffffff" /> Business Reports</Link>
          <Link to="/admin/certificates" className="quick-action-tile"><Award size={16} color="#e5e5e5" /> Certificates</Link>
        </div>
        <div className="form-hint" style={{ marginTop: 12 }}>Snapshot generated {formatDate(new Date(), true)} · Read-only executive access enforced by backend RBAC.</div>
      </div>
    </div>
  );
}
