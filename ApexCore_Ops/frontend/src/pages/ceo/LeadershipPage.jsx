import { useState, useEffect } from 'react';
import { Briefcase, AlertCircle } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import DataTable from '../../components/common/DataTable';

export default function LeadershipPage() {
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await employeeService.getLeadership();
      setLeaders(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load leadership directory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const columns = [
    { key: 'name', label: 'Leader', render: (l) => <div><div style={{ fontWeight: 600 }}>{l.name}</div><div className="form-hint">{l.email}</div></div> },
    { key: 'roleLabel', label: 'System Role', render: (l) => <span className={getStatusBadgeClass(l.role)}>{l.roleLabel}</span> },
    { key: 'empId', label: 'Employee ID', render: (l) => <span className="mono">{l.employee?.employeeId || '—'}</span> },
    { key: 'designation', label: 'Designation', render: (l) => l.employee?.designation || '—' },
    { key: 'department', label: 'Department', render: (l) => l.employee?.department?.name || '—' },
    { key: 'lastLogin', label: 'Last Active', render: (l) => formatDate(l.lastLoginAt, true) },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Leadership Information</h1>
          <p className="page-description">Active executives, administrators, HR leads, and team leaders across the organization.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="glass-card">
        <div className="card-header">
          <div className="card-title"><Briefcase size={18} color="#ffffff" /> Active Leadership ({leaders.length})</div>
        </div>
        {loading ? <Loader label="Loading leadership directory..." /> : <DataTable columns={columns} data={leaders} emptyTitle="No leadership accounts found" />}
      </div>
    </div>
  );
}
