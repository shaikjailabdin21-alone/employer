import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Users, Building2, Network, FolderKanban, Eye, ClipboardList, Inbox, MessageSquareLock } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';
import Loader from '../../components/common/Loader';

export default function HRDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    employeeService
      .getDashboardStats()
      .then(setStats)
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader label="Loading HR overview..." />;
  const m = stats?.metrics || {};
  const deptData = stats?.charts?.departmentDistribution || [];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">HR Authorized Read-Only Workspace</div>
          <h1 className="welcome-title">Welcome, {user?.name}</h1>
          <p className="welcome-sub">
            Company-wide visibility across employees, departments, teams, projects, tests, and results.
            Record editing, account administration, Audit History, and Backups remain restricted to Administrators.
          </p>
        </div>
        <span className="badge badge-info" style={{ zIndex: 1, padding: '8px 14px', fontSize: '0.8rem' }}>
          <Eye size={15} /> Read-Only Access
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Employees</div>
            <div className="kpi-value">{m.activeEmployees ?? 0}</div>
            <div className="kpi-hint">{m.formerEmployees ?? 0} former preserved</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Users size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Departments</div>
            <div className="kpi-value">{m.departmentsCount ?? 0}</div>
            <div className="kpi-hint">{m.teamsCount ?? 0} active teams</div>
          </div>
          <div className="kpi-icon kpi-purple"><Building2 size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Projects</div>
            <div className="kpi-value">{m.activeProjects ?? 0}</div>
            <div className="kpi-hint">{m.completedProjects ?? 0} completed</div>
          </div>
          <div className="kpi-icon kpi-blue"><FolderKanban size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Published Tests</div>
            <div className="kpi-value">{m.publishedTests ?? 0}</div>
            <div className="kpi-hint">{m.publishedPolicies ?? 0} active policies</div>
          </div>
          <div className="kpi-icon kpi-green"><ClipboardList size={21} /></div>
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Building2 size={18} color="#ffffff" /> Headcount by Department</div>
          </div>
          {deptData.length === 0 ? (
            <div className="empty-state">No department headcount records yet.</div>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={deptData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                  <XAxis dataKey="name" stroke="#a3a3a3" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#a3a3a3" fontSize={12} />
                  <Tooltip contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }} />
                  <Bar dataKey="count" fill="#e5e5e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title">HR Views &amp; Self-Service</div>
          </div>
          <div className="quick-actions-grid">
            <Link to="/admin/people?tab=employees" className="quick-action-tile"><Users size={16} color="#ffffff" /> Directory</Link>
            <Link to="/admin/organization?tab=departments" className="quick-action-tile"><Building2 size={16} color="#e5e5e5" /> Departments</Link>
            <Link to="/admin/organization?tab=teams" className="quick-action-tile"><Network size={16} color="#d4d4d4" /> Teams</Link>
            <Link to="/admin/projects" className="quick-action-tile"><FolderKanban size={16} color="#ffffff" /> Projects</Link>
            <Link to="/employee/requests" className="quick-action-tile"><Inbox size={16} color="#e5e5e5" /> My Requests</Link>
            <Link to="/employee/feedback" className="quick-action-tile"><MessageSquareLock size={16} color="#d4d4d4" /> My Feedback</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
