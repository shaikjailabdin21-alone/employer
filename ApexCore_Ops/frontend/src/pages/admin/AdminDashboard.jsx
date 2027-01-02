import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FolderKanban,
  Building2,
  ShieldCheck,
  DatabaseBackup,
  History,
  Inbox,
  MessageSquareLock,
  ArrowRight,
  FileText,
  Award,
  Download,
  Briefcase,
  CalendarClock,
  UserPlus,
  AlertCircle,
  CheckSquare,
  Clock,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { employeeService } from '../../services/employeeService';
import { opsService } from '../../services/opsService';
import { certificateService } from '../../services/certificateService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Loader from '../../components/common/Loader';

const PIE_COLORS = ['#ffffff', '#d4d4d4', '#a3a3a3', '#737373', '#404040'];

export default function AdminDashboard() {
  const { user, stepUpStatus } = useAuth();
  const { addToast } = useNotifications();
  const [stats, setStats] = useState(null);
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      employeeService.getDashboardStats(),
      opsService.listTests().catch(() => []),
    ])
      .then(([statsData, testList]) => {
        setStats(statsData);
        setTests(Array.isArray(testList) ? testList : []);
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader label="Loading live operations telemetry..." />;

  const m = stats?.metrics || {};
  const roleData = stats?.charts?.roleDistribution || [];
  const deptData = stats?.charts?.departmentDistribution || [];
  const projectData = stats?.charts?.projectStatuses || [];
  const roleSummary = stats?.roleSummary || [];
  const recentCertificates = stats?.recentCertificates || [];

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const upcomingExams = tests
    .filter((t) => t.status !== 'archived' && t.status !== 'completed' && t.testDate && new Date(t.testDate) >= startOfToday)
    .sort((a, b) => new Date(a.testDate) - new Date(b.testDate));

  const roleColumns = [
    {
      key: 'role',
      label: 'Role / Designation',
      render: (r) => <strong style={{ color: 'var(--accent-cyan)' }}>{r.role}</strong>,
    },
    {
      key: 'members',
      label: 'Working Members',
      render: (r) => <span className="badge badge-info">{r.members}</span>,
    },
    {
      key: 'totalProjects',
      label: 'Total Projects',
      render: (r) => <span className="tabular">{r.totalProjects}</span>,
    },
    {
      key: 'completedProjects',
      label: 'Completed Projects',
      render: (r) => <span className="badge badge-success">{r.completedProjects}</span>,
    },
  ];

  const certColumns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (c) => (
        <div>
          <strong>{c.employee?.fullName || '—'}</strong>
          <div className="form-hint mono">{c.employee?.employeeId || '—'} · {c.employee?.designation || 'Employee'}</div>
        </div>
      ),
    },
    {
      key: 'title',
      label: 'Certificate Name',
      render: (c) => <strong>{c.title}</strong>,
    },
    {
      key: 'issuer',
      label: 'Issued By',
      render: (c) => c.issuer || '—',
    },
    {
      key: 'notes',
      label: 'Description',
      render: (c) => (
        <span className="form-hint" style={{ maxWidth: 260, display: 'inline-block' }}>
          {c.notes || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Document',
      render: (c) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {c.file?.storedName ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                try {
                  await certificateService.download(c._id, c.file.originalName);
                } catch (err) {
                  addToast(getApiErrorMessage(err), 'error');
                }
              }}
            >
              <Download size={13} /> Download
            </button>
          ) : (
            <span className="form-hint">No file</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Administrator Command Center · FULLNESS LABS RECORDS</div>
          <h1 className="welcome-title">Welcome back, {user?.name}</h1>
          <p className="welcome-sub">
            Live company overview from MongoDB: total working members &amp; employees, role-wise completed projects,
            employee certificates, and immutable security history.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, zIndex: 1, flexWrap: 'wrap' }}>
          <Link to="/admin/employees" className="btn btn-primary">
            <Users size={16} /> Employees ({m.activeEmployees ?? 0})
          </Link>
          <Link to="/admin/projects" className="btn btn-secondary">
            <FolderKanban size={16} /> Projects ({m.totalProjects ?? 0})
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Employees</div>
            <div className="kpi-value">{m.activeEmployees ?? 0}</div>
            <div className="kpi-hint">{m.totalMembers ?? 0} active accounts · {m.formerEmployees ?? 0} former</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Users size={21} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Projects</div>
            <div className="kpi-value">{m.activeProjects ?? 0}</div>
            <div className="kpi-hint">{m.completedProjects ?? 0} completed · {m.totalProjects ?? 0} total</div>
          </div>
          <div className="kpi-icon kpi-green"><FolderKanban size={21} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Requests</div>
            <div className="kpi-value">{m.pendingRequests ?? 0}</div>
            <div className="kpi-hint">{m.pendingRegistrations ?? 0} pending registration(s)</div>
          </div>
          <div className="kpi-icon kpi-amber"><Inbox size={21} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Upcoming Exams</div>
            <div className="kpi-value">{upcomingExams.length}</div>
            <div className="kpi-hint">{m.publishedTests ?? 0} published · {m.certificatesCount ?? 0} certificate(s)</div>
          </div>
          <div className="kpi-icon kpi-purple"><CalendarClock size={21} /></div>
        </div>
      </div>

      {/* Role-wise Members & Completed Projects Breakdown */}
      <div className="glass-card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <div className="card-title"><Briefcase size={18} color="#ffffff" /> Members &amp; Completed Projects by Role</div>
            <div className="card-subtitle">Live breakdown across Designer, Developer, CO, COO, and other company roles</div>
          </div>
        </div>
        <DataTable
          columns={roleColumns}
          data={roleSummary}
          keyField="role"
          emptyTitle="No roles recorded yet"
          emptySubtitle="Role statistics appear automatically as employees register and complete projects."
        />
      </div>

      {/* Charts Row */}
      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <div className="card-title"><Building2 size={18} color="#ffffff" /> Workforce by Role</div>
              <div className="card-subtitle">Active employee count per designation</div>
            </div>
          </div>
          {roleData.length === 0 && deptData.length === 0 ? (
            <div className="empty-state" style={{ padding: 36 }}>
              <span>No active employee records yet.</span>
            </div>
          ) : (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <BarChart data={roleData.length > 0 ? roleData : deptData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                  <XAxis dataKey="name" stroke="#a3a3a3" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#a3a3a3" fontSize={12} />
                  <Tooltip
                    contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }}
                  />
                  <Bar dataKey="count" fill="#ffffff" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <div className="card-title"><FolderKanban size={18} color="#e5e5e5" /> Project Status Overview</div>
              <div className="card-subtitle">Breakdown by project lifecycle status</div>
            </div>
            <Link to="/admin/projects" className="btn btn-ghost btn-sm">View <ArrowRight size={14} /></Link>
          </div>
          {projectData.length === 0 ? (
            <div className="empty-state" style={{ padding: 36 }}>
              <span>No projects created yet.</span>
            </div>
          ) : (
            <>
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={projectData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={82} paddingAngle={4}>
                      {projectData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.38)', borderRadius: 10, color: '#ffffff' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {projectData.map((p, i) => (
                  <span key={p.name} className="badge badge-neutral" style={{ gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    {String(p.name).replace('_', ' ')}: <strong>{p.value}</strong>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Upcoming Exams & Pending Administrative Actions */}
      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <div className="card-title"><CalendarClock size={18} color="#ffffff" /> Upcoming Weekly Exams</div>
              <div className="card-subtitle">Scheduled exams from live database</div>
            </div>
            <Link to="/admin/tests" className="btn btn-ghost btn-sm">Manage <ArrowRight size={14} /></Link>
          </div>
          {upcomingExams.length === 0 ? (
            <div className="empty-state" style={{ padding: 28 }}>
              <CalendarClock size={28} opacity={0.4} />
              <span>No upcoming exams scheduled right now.</span>
            </div>
          ) : (
            <div className="activity-list">
              {upcomingExams.slice(0, 5).map((exam) => (
                <div key={exam._id} className="activity-item">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      {exam.title} <span className="mono form-hint">({exam.code})</span>
                    </div>
                    <div className="form-hint">
                      Week {exam.weekNumber} · {formatDate(exam.testDate)} · {(exam.subjects || []).length} subject(s)
                    </div>
                  </div>
                  <span className={getStatusBadgeClass(exam.status)}>{exam.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <div className="card-title"><AlertCircle size={18} color="#e5e5e5" /> Pending Administrative Actions</div>
              <div className="card-subtitle">Live items requiring Administrator attention</div>
            </div>
          </div>
          <div className="activity-list">
            <Link to="/admin/employee-requests" className="activity-item" style={{ alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <UserPlus size={16} color="#ffffff" /> Registration Queue
              </span>
              <span className={`badge ${(m.pendingRegistrations ?? 0) > 0 ? 'badge-warning' : 'badge-success'}`}>
                {m.pendingRegistrations ?? 0} pending
              </span>
            </Link>
            <Link to="/admin/requests" className="activity-item" style={{ alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <Inbox size={16} color="#d4d4d4" /> Employee Requests
              </span>
              <span className={`badge ${(m.pendingRequests ?? 0) > 0 ? 'badge-warning' : 'badge-success'}`}>
                {m.pendingRequests ?? 0} open
              </span>
            </Link>
            <Link to="/admin/feedback" className="activity-item" style={{ alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <MessageSquareLock size={16} color="#e5e5e5" /> Confidential Feedback
              </span>
              <span className={`badge ${(m.submittedFeedback ?? 0) > 0 ? 'badge-purple' : 'badge-neutral'}`}>
                {m.submittedFeedback ?? 0} new
              </span>
            </Link>
            <Link to="/admin/security" className="activity-item" style={{ alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <ShieldCheck size={16} color="#ffffff" /> Admin Step-up Security
              </span>
              <span className={`badge ${stepUpStatus?.configured ? 'badge-success' : 'badge-warning'}`}>
                {stepUpStatus?.configured ? 'Configured' : 'Action Needed'}
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Employee Certificates Panel */}
      <div className="glass-card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <div className="card-title"><Award size={18} color="#e5e5e5" /> Employee Certificates</div>
            <div className="card-subtitle">Certificates submitted by employees across the organization</div>
          </div>
          <span className="badge badge-purple">{m.certificatesCount ?? 0} total</span>
        </div>
        <DataTable
          columns={certColumns}
          data={recentCertificates}
          emptyTitle="No employee certificates uploaded yet"
          emptySubtitle="Employees can add certificates from their My Profile page."
        />
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><History size={18} color="#d4d4d4" /> Recent Activity &amp; Audit Trail</div>
            <Link to="/admin/audit" className="btn btn-ghost btn-sm">View All <ArrowRight size={14} /></Link>
          </div>
          {(stats?.recentAudit || []).length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>No audit entries recorded yet.</div>
          ) : (
            <div className="activity-list">
              {stats.recentAudit.map((entry) => (
                <div key={entry._id} className="activity-item">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                      <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--accent-cyan)', fontWeight: 700 }}>{entry.action}</span>
                      <span className={getStatusBadgeClass(entry.status)}>{entry.status}</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>{entry.description}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      By {entry.actorName} · {formatDate(entry.timestamp, true)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><ShieldCheck size={18} color="#ffffff" /> Security Posture</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="activity-item">
                <span style={{ fontSize: '0.84rem' }}>Step-up Secret</span>
                <span className={`badge ${stepUpStatus?.configured ? 'badge-success' : 'badge-warning'}`}>
                  {stepUpStatus?.configured ? 'Configured' : 'Action Needed'}
                </span>
              </div>
              <div className="activity-item">
                <span style={{ fontSize: '0.84rem' }}>Audit Records</span>
                <span className="badge badge-info">{m.auditLogsCount ?? 0}</span>
              </div>
              <div className="activity-item">
                <span style={{ fontSize: '0.84rem' }}>Encrypted Backups</span>
                <span className="badge badge-purple">{m.backupsCount ?? 0}</span>
              </div>
              <Link to="/admin/security" className="btn btn-secondary btn-sm" style={{ marginTop: 4 }}>
                Manage Security Settings
              </Link>
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header">
              <div className="card-title">Quick Actions</div>
            </div>
            <div className="quick-actions-grid">
              <Link to="/admin/users" className="quick-action-tile"><ShieldCheck size={16} color="#ffffff" /> User Management</Link>
              <Link to="/admin/employees" className="quick-action-tile"><Users size={16} color="#ffffff" /> Employees</Link>
              <Link to="/admin/tasks" className="quick-action-tile"><CheckSquare size={16} color="#e5e5e5" /> Tasks</Link>
              <Link to="/admin/attendance" className="quick-action-tile"><Clock size={16} color="#d4d4d4" /> Attendance</Link>
              <Link to="/admin/certificates" className="quick-action-tile"><Award size={16} color="#e5e5e5" /> Certificates</Link>
              <Link to="/admin/reports" className="quick-action-tile"><BarChart3 size={16} color="#ffffff" /> Reports</Link>
              <Link to="/admin/projects" className="quick-action-tile"><FolderKanban size={16} color="#e5e5e5" /> Projects</Link>
              <Link to="/admin/results" className="quick-action-tile"><Award size={16} color="#d4d4d4" /> Marks &amp; Results</Link>
              <Link to="/admin/policies" className="quick-action-tile"><FileText size={16} color="#ffffff" /> Policies</Link>
              <Link to="/admin/backups" className="quick-action-tile"><DatabaseBackup size={16} color="#e5e5e5" /> Backups</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
