import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Download, AlertCircle } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { opsService } from '../../services/opsService';
import { getApiErrorMessage } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function ReportsPage() {
  const { addToast } = useNotifications();
  const [searchParams] = useSearchParams();
  const view = searchParams.get('view') || 'overview';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const stats = await employeeService.getDashboardStats();
      setData(stats);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleExportResults = async () => {
    setExporting(true);
    try {
      await opsService.exportResultsCsv();
      addToast('Marks & Results CSV exported.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <Loader label="Compiling live reports..." />;

  const m = data?.metrics || {};
  const roleSummary = data?.roleSummary || [];
  const depts = data?.charts?.departmentDistribution || [];
  const titleMap = {
    executive: 'Executive Business Reports',
    operations: 'Operational Reports',
    overview: 'Reports & Analytics',
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{titleMap[view] || titleMap.overview}</h1>
          <p className="page-description">Live MongoDB metrics aggregated across workforce, projects, tasks, and attendance.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={exporting} onClick={handleExportResults}>
          <Download size={16} /> {exporting ? 'Exporting...' : 'Export Results CSV'}
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card"><div><div className="kpi-label">Active Employees</div><div className="kpi-value">{m.activeEmployees ?? 0}</div><div className="kpi-hint">{m.formerEmployees ?? 0} former preserved</div></div><div className="kpi-icon kpi-cyan"><BarChart3 size={20} /></div></div>
        <div className="kpi-card"><div><div className="kpi-label">Project Completion</div><div className="kpi-value">{m.completionRate ?? 0}%</div><div className="kpi-hint">{m.completedProjects ?? 0} / {m.totalProjects ?? 0} projects</div></div><div className="kpi-icon kpi-purple"><BarChart3 size={20} /></div></div>
        <div className="kpi-card"><div><div className="kpi-label">Task Completion</div><div className="kpi-value">{m.taskCompletionRate ?? 0}%</div><div className="kpi-hint">{m.completedTasks ?? 0} / {m.totalTasks ?? 0} tasks</div></div><div className="kpi-icon kpi-green"><BarChart3 size={20} /></div></div>
        <div className="kpi-card"><div><div className="kpi-label">Present Today</div><div className="kpi-value">{m.todayAttendancePresent ?? 0}</div><div className="kpi-hint">{m.certificatesCount ?? 0} certificates</div></div><div className="kpi-icon kpi-blue"><BarChart3 size={20} /></div></div>
      </div>

      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header"><div className="card-title">Role-wise Workforce &amp; Projects</div></div>
          <div className="table-wrapper">
            <table className="data-table" style={{ minWidth: 380 }}>
              <thead><tr><th>Role / Designation</th><th>Members</th><th>Projects</th><th>Completed</th></tr></thead>
              <tbody>
                {roleSummary.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No data yet.</td></tr>
                ) : roleSummary.map((r) => (
                  <tr key={r.role}><td style={{ fontWeight: 600 }}>{r.role}</td><td>{r.members}</td><td>{r.totalProjects}</td><td>{r.completedProjects}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header"><div className="card-title">Department Headcount</div></div>
          <div className="table-wrapper">
            <table className="data-table" style={{ minWidth: 300 }}>
              <thead><tr><th>Department</th><th>Active Staff</th></tr></thead>
              <tbody>
                {depts.length === 0 ? (
                  <tr><td colSpan={2} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No departments yet.</td></tr>
                ) : depts.map((d) => (
                  <tr key={d.name}><td style={{ fontWeight: 600 }}>{d.name}</td><td>{d.count}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-hint" style={{ marginTop: 12 }}>Generated {formatDate(new Date(), true)}</div>
        </div>
      </div>
    </div>
  );
}
