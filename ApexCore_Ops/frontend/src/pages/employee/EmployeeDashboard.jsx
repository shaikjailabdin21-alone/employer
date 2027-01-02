import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Award, FileText, Inbox, MessageSquareLock, ArrowRight, User, Clock, CheckSquare } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function EmployeeDashboard() {
  const { user, employee } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    employeeService
      .getDashboardStats()
      .then(setStats)
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loader label="Loading your personal workspace..." />;

  const m = stats?.metrics || {};
  const trendData = [...(stats?.myResults || [])]
    .reverse()
    .map((r) => ({ name: r.test?.weekNumber ? `W${r.test.weekNumber}` : r.test?.code || 'Test', score: r.percentage }));

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">
            {employee?.designation || 'Employee Self-Service Portal'} {employee?.employeeId ? `· ${employee.employeeId}` : ''}
          </div>
          <h1 className="welcome-title">Welcome, {user?.name}</h1>
          <p className="welcome-sub">
            Access your assigned projects, protected documents, personal test results, company policy
            acknowledgements, requests, and confidential feedback.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, zIndex: 1, flexWrap: 'wrap' }}>
          <Link to="/employee/policies" className="btn btn-primary">
            <FileText size={16} /> Policies ({m.pendingPolicies ?? 0} Pending)
          </Link>
          <Link to="/employee/requests" className="btn btn-secondary">
            <Inbox size={16} /> Submit Request
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">My Projects</div>
            <div className="kpi-value">{m.myProjects ?? 0}</div>
          </div>
          <div className="kpi-icon kpi-cyan"><FolderKanban size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Average Score</div>
            <div className="kpi-value">{m.averageScore ?? 0}%</div>
            <div className="kpi-hint">{m.publishedResults ?? 0} published result(s)</div>
          </div>
          <div className="kpi-icon kpi-purple"><Award size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Policies</div>
            <div className="kpi-value">{m.pendingPolicies ?? 0}</div>
            <div className="kpi-hint">Awaiting acknowledgement</div>
          </div>
          <div className="kpi-icon kpi-amber"><FileText size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Open Requests</div>
            <div className="kpi-value">{m.openRequests ?? 0}</div>
            <div className="kpi-hint">{m.myFeedbackCount ?? 0} confidential feedback sent</div>
          </div>
          <div className="kpi-icon kpi-green"><Inbox size={21} /></div>
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Award size={18} color="#ffffff" /> My Performance Trend</div>
            <Link to="/employee/results" className="btn btn-ghost btn-sm">Details <ArrowRight size={14} /></Link>
          </div>
          {trendData.length === 0 ? (
            <div className="empty-state">No published assessment results yet.</div>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ffffff" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                  <XAxis dataKey="name" stroke="#a3a3a3" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#a3a3a3" fontSize={12} />
                  <Tooltip contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }} />
                  <Area type="monotone" dataKey="score" stroke="#ffffff" fillOpacity={1} fill="url(#scoreGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title">My Workspace Shortcuts</div>
          </div>
          <div className="quick-actions-grid">
            <Link to="/my-attendance" className="quick-action-tile"><Clock size={16} color="#ffffff" /> My Attendance</Link>
            <Link to="/my-tasks" className="quick-action-tile"><CheckSquare size={16} color="#e5e5e5" /> My Tasks</Link>
            <Link to="/employee/projects" className="quick-action-tile"><FolderKanban size={16} color="#ffffff" /> My Projects</Link>
            <Link to="/employee/results" className="quick-action-tile"><Award size={16} color="#e5e5e5" /> My Results</Link>
            <Link to="/employee/policies" className="quick-action-tile"><FileText size={16} color="#d4d4d4" /> Policies</Link>
            <Link to="/employee/requests" className="quick-action-tile"><Inbox size={16} color="#ffffff" /> My Requests</Link>
            <Link to="/employee/feedback" className="quick-action-tile"><MessageSquareLock size={16} color="#e5e5e5" /> Feedback</Link>
            <Link to="/profile" className="quick-action-tile"><User size={16} color="#d4d4d4" /> My Profile</Link>
          </div>

          {(stats?.myRequests || []).length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 8 }}>Recent Requests</div>
              <div className="activity-list">
                {stats.myRequests.slice(0, 3).map((r) => (
                  <div key={r._id} className="activity-item">
                    <div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{r.subject}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{r.ticketNumber} · {formatDate(r.createdAt)}</div>
                    </div>
                    <span className={getStatusBadgeClass(r.status)}>{r.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
