import { useState, useEffect } from 'react';
import { Clock, LogIn, LogOut, Plus, AlertCircle } from 'lucide-react';
import { attendanceService } from '../../services/attendanceService';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate, getStatusBadgeClass, userHasPermission } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function AttendancePage({ mode = 'self' }) {
  const { user } = useAuth();
  const { addToast } = useNotifications();
  const isManageView = mode === 'manage';
  const canManage = isManageView && userHasPermission(user, 'attendance:manage');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Self state
  const [selfData, setSelfData] = useState({ today: '', todayRecord: null, records: [], summary: {} });
  const [workMode, setWorkMode] = useState('onsite');

  // Manage state
  const [listData, setListData] = useState({ records: [], summaryDate: '', summary: {} });
  const [filterDate, setFilterDate] = useState('');
  const [employees, setEmployees] = useState([]);
  const [markOpen, setMarkOpen] = useState(false);
  const [markForm, setMarkForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'present',
    workMode: 'onsite',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      if (isManageView) {
        const params = filterDate ? { date: filterDate } : {};
        const [res, emps] = await Promise.all([
          attendanceService.list(params),
          canManage ? employeeService.list({ view: 'current' }) : Promise.resolve([]),
        ]);
        setListData(res);
        setEmployees(emps);
      } else {
        const res = await attendanceService.getMy();
        setSelfData(res);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load attendance records.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManageView, filterDate]);

  const handleCheckIn = async () => {
    setBusy(true);
    try {
      await attendanceService.checkIn({ workMode });
      addToast('Checked in successfully.', 'success');
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setBusy(true);
    try {
      await attendanceService.checkOut();
      addToast('Checked out successfully.', 'success');
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMark = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await attendanceService.upsert(markForm);
      addToast('Attendance saved.', 'success');
      setMarkOpen(false);
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const selfCols = [
    { key: 'date', label: 'Date', render: (r) => <span className="mono">{r.date}</span> },
    { key: 'status', label: 'Status', render: (r) => <span className={getStatusBadgeClass(r.status)}>{r.status.replace('_', ' ')}</span> },
    { key: 'workMode', label: 'Mode', render: (r) => <span style={{ textTransform: 'capitalize' }}>{r.workMode}</span> },
    { key: 'in', label: 'Check In', render: (r) => formatDate(r.checkInAt, true) },
    { key: 'out', label: 'Check Out', render: (r) => formatDate(r.checkOutAt, true) },
    { key: 'notes', label: 'Notes', render: (r) => r.notes || '—' },
  ];

  const manageCols = [
    { key: 'employee', label: 'Employee', render: (r) => <div><div style={{ fontWeight: 600 }}>{r.employee?.fullName || '—'}</div><div className="form-hint mono">{r.employee?.employeeId || '—'}</div></div> },
    { key: 'department', label: 'Department', render: (r) => r.employee?.department?.name || '—' },
    { key: 'date', label: 'Date', render: (r) => <span className="mono">{r.date}</span> },
    { key: 'status', label: 'Status', render: (r) => <span className={getStatusBadgeClass(r.status)}>{r.status.replace('_', ' ')}</span> },
    { key: 'workMode', label: 'Mode', render: (r) => <span style={{ textTransform: 'capitalize' }}>{r.workMode}</span> },
    { key: 'in', label: 'Check In', render: (r) => formatDate(r.checkInAt, true) },
    { key: 'out', label: 'Check Out', render: (r) => formatDate(r.checkOutAt, true) },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isManageView ? 'Attendance Management' : 'My Attendance'}</h1>
          <p className="page-description">
            {isManageView
              ? 'Monitor daily workforce attendance and mark status adjustments.'
              : 'Record daily check-in/check-out and review your attendance history.'}
          </p>
        </div>
        {canManage && (
          <button type="button" className="btn btn-primary" onClick={() => setMarkOpen(true)}>
            <Plus size={16} /> Mark Attendance
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      {!isManageView && (
        <div className="glass-card" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div>
              <div className="card-title"><Clock size={18} color="#ffffff" /> Today ({selfData.today || '—'})</div>
              <div className="form-hint" style={{ marginTop: 4 }}>
                {selfData.todayRecord?.checkInAt
                  ? `Checked in: ${formatDate(selfData.todayRecord.checkInAt, true)}${selfData.todayRecord.checkOutAt ? ` · Checked out: ${formatDate(selfData.todayRecord.checkOutAt, true)}` : ''}`
                  : 'You have not checked in today yet.'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {!selfData.todayRecord?.checkInAt && (
                <>
                  <select className="form-control" style={{ width: 130 }} value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
                    <option value="onsite">Onsite</option>
                    <option value="remote">Remote</option>
                    <option value="field">Field</option>
                  </select>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={handleCheckIn}>
                    <LogIn size={16} /> Check In
                  </button>
                </>
              )}
              {selfData.todayRecord?.checkInAt && !selfData.todayRecord?.checkOutAt && (
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleCheckOut}>
                  <LogOut size={16} /> Check Out
                </button>
              )}
              {selfData.todayRecord?.checkOutAt && <span className="badge badge-success">Completed for Today</span>}
            </div>
          </div>
        </div>
      )}

      {isManageView && (
        <div className="kpi-grid">
          <div className="kpi-card"><div><div className="kpi-label">Present ({listData.summaryDate})</div><div className="kpi-value">{listData.summary?.present ?? 0}</div></div><div className="kpi-icon kpi-cyan"><Clock size={20} /></div></div>
          <div className="kpi-card"><div><div className="kpi-label">Late</div><div className="kpi-value">{listData.summary?.late ?? 0}</div></div><div className="kpi-icon kpi-amber"><Clock size={20} /></div></div>
          <div className="kpi-card"><div><div className="kpi-label">Absent</div><div className="kpi-value">{listData.summary?.absent ?? 0}</div></div><div className="kpi-icon kpi-rose"><Clock size={20} /></div></div>
          <div className="kpi-card"><div><div className="kpi-label">On Leave</div><div className="kpi-value">{listData.summary?.on_leave ?? 0}</div></div><div className="kpi-icon kpi-purple"><Clock size={20} /></div></div>
        </div>
      )}

      <div className="glass-card">
        {isManageView && (
          <div className="toolbar">
            <div className="toolbar-group">
              <input type="date" className="form-control" style={{ width: 180 }} value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
              {filterDate && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilterDate('')}>Clear Date</button>}
            </div>
            <span className="form-hint">{listData.records.length} record(s)</span>
          </div>
        )}
        {loading ? (
          <Loader label="Loading attendance..." />
        ) : (
          <DataTable
            columns={isManageView ? manageCols : selfCols}
            data={isManageView ? listData.records : selfData.records}
            emptyTitle="No attendance records yet"
          />
        )}
      </div>

      <Modal isOpen={markOpen} onClose={() => setMarkOpen(false)} title="Mark Attendance" icon={<Clock size={18} color="#ffffff" />}>
        <form onSubmit={handleSaveMark} className="form-grid">
          <div className="form-group span-2">
            <label className="form-label">Employee *</label>
            <select className="form-control" required value={markForm.employeeId} onChange={(e) => setMarkForm({ ...markForm, employeeId: e.target.value })}>
              <option value="">Select employee...</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>{emp.fullName} ({emp.employeeId})</option>
              ))}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Date *</label><input type="date" className="form-control" required value={markForm.date} onChange={(e) => setMarkForm({ ...markForm, date: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={markForm.status} onChange={(e) => setMarkForm({ ...markForm, status: e.target.value })}>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
              <option value="absent">Absent</option>
              <option value="on_leave">On Leave</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Work Mode</label>
            <select className="form-control" value={markForm.workMode} onChange={(e) => setMarkForm({ ...markForm, workMode: e.target.value })}>
              <option value="onsite">Onsite</option>
              <option value="remote">Remote</option>
              <option value="field">Field</option>
            </select>
          </div>
          <div className="form-group"><label className="form-label">Notes</label><input className="form-control" value={markForm.notes} onChange={(e) => setMarkForm({ ...markForm, notes: e.target.value })} /></div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setMarkOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
