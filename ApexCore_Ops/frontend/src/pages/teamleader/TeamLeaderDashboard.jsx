import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Users, FolderKanban, Award, Network, ArrowRight } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';
import { getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function TeamLeaderDashboard() {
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

  if (loading) return <Loader label="Loading team command center..." />;

  const m = stats?.metrics || {};
  const teams = stats?.teams || [];
  const projects = stats?.teamProjects || [];
  const results = stats?.teamResults || [];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Team Leader Workspace</div>
          <h1 className="welcome-title">Welcome, {user?.name}</h1>
          <p className="welcome-sub">
            Monitor your assigned primary team members, team projects, and authorized published assessment results.
            Editing employee records, teams, or marks is restricted to Administrators.
          </p>
        </div>
        <Link to="/employee/projects" className="btn btn-primary" style={{ zIndex: 1 }}>
          <FolderKanban size={16} /> View Team Projects
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Assigned Teams</div>
            <div className="kpi-value">{m.assignedTeams ?? 0}</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Network size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Team Members</div>
            <div className="kpi-value">{m.teamMembers ?? 0}</div>
          </div>
          <div className="kpi-icon kpi-purple"><Users size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Team Projects</div>
            <div className="kpi-value">{m.teamProjects ?? 0}</div>
          </div>
          <div className="kpi-icon kpi-blue"><FolderKanban size={21} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Published Team Results</div>
            <div className="kpi-value">{m.publishedTeamResults ?? 0}</div>
          </div>
          <div className="kpi-icon kpi-green"><Award size={21} /></div>
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Users size={18} color="#ffffff" /> Assigned Team Roster</div>
          </div>
          {teams.length === 0 ? (
            <div className="empty-state">You are not currently assigned to lead an active team.</div>
          ) : (
            teams.map((t) => (
              <div key={t._id} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong>{t.name} <span className="mono" style={{ color: 'var(--accent-cyan)', fontSize: '0.8rem' }}>({t.code})</span></strong>
                  <span className="badge badge-info">{t.department?.name || 'Dept'}</span>
                </div>
                <div className="activity-list">
                  {(t.members || []).map((mem) => (
                    <div key={mem._id} className="activity-item">
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{mem.fullName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {mem.employeeId} · {mem.designation}
                        </div>
                      </div>
                      <span className={getStatusBadgeClass(mem.employmentStatus)}>{mem.employmentStatus}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Award size={18} color="#e5e5e5" /> Authorized Team Results</div>
            <Link to="/admin/results" className="btn btn-ghost btn-sm">All <ArrowRight size={14} /></Link>
          </div>
          {results.length === 0 ? (
            <div className="empty-state">No published results for your team yet.</div>
          ) : (
            <div className="activity-list">
              {results.map((r) => (
                <div key={r._id} className="activity-item">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{r.employee?.fullName} · {r.test?.title}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Week {r.test?.weekNumber} · {r.employee?.employeeId}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>{r.percentage}%</div>
                    <span className="badge badge-purple">Grade {r.grade}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="glass-card">
        <div className="card-header">
          <div className="card-title"><FolderKanban size={18} color="#d4d4d4" /> Active Team Projects</div>
        </div>
        {projects.length === 0 ? (
          <div className="empty-state">No projects are currently assigned to your team.</div>
        ) : (
          <div className="grid-3" style={{ marginBottom: 0 }}>
            {projects.map((p) => (
              <div key={p._id} className="activity-item" style={{ flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <strong>{p.name}</strong>
                  <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${p.progress || 0}%` }} />
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{p.code} · {p.progress || 0}% complete</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
