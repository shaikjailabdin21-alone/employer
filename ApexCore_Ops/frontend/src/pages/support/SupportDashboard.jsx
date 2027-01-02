import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, Clock, CheckSquare, Inbox, User, AlertCircle, LogIn, LogOut } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { attendanceService } from '../../services/attendanceService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function SupportDashboard() {
  const { user, employee } = useAuth();
  const { addToast } = useNotifications();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await employeeService.getDashboardStats();
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load Support Staff workspace.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAttendance = async (action) => {
    setChecking(true);
    try {
      if (action === 'in') {
        await attendanceService.checkIn({ workMode: 'onsite' });
        addToast('Checked in for duty.', 'success');
      } else {
        await attendanceService.checkOut();
        addToast('Checked out cleanly.', 'success');
      }
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setChecking(false);
    }
  };

  if (loading) return <Loader label="Loading Support Overview..." />;

  const m = data?.metrics || {};
  const today = data?.todayAttendance;
  const duties = (data?.myTasks || []).filter((t) => t.category === 'duty' || t.category === 'support' || t.category === 'general');

  return (
    <div className="fade-in">
      <div className="welcome-banner">
        <div>
          <div className="welcome-kicker">Labor / Support Staff · {employee?.employeeId || 'SUPPORT'}</div>
          <h1 className="welcome-title">Welcome, {user?.name}</h1>
          <p className="welcome-sub">
            Mark your daily attendance, review assigned duties, and post status updates from one simple workspace.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {!today?.checkInAt ? (
            <button type="button" className="btn btn-primary" disabled={checking} onClick={() => handleAttendance('in')}>
              <LogIn size={16} /> Check In Now
            </button>
          ) : !today?.checkOutAt ? (
            <button type="button" className="btn btn-secondary" disabled={checking} onClick={() => handleAttendance('out')}>
              <LogOut size={16} /> Check Out
            </button>
          ) : (
            <span className="badge badge-success">Shift Completed</span>
          )}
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
            <div className="kpi-label">Today&apos;s Status</div>
            <div className="kpi-value" style={{ fontSize: '1.35rem', textTransform: 'capitalize' }}>
              {today?.status ? today.status.replace('_', ' ') : 'Pending'}
            </div>
            <div className="kpi-hint">{today?.checkInAt ? `In: ${formatDate(today.checkInAt, true)}` : 'Tap Check In above'}</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Clock size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Assigned Duties</div>
            <div className="kpi-value">{m.myTasksActive ?? 0}</div>
            <div className="kpi-hint">{m.myTasksTotal ?? 0} total assigned</div>
          </div>
          <div className="kpi-icon kpi-purple"><Wrench size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Completed Duties</div>
            <div className="kpi-value">{m.myTasksCompleted ?? 0}</div>
            <div className="kpi-hint">Finished tasks</div>
          </div>
          <div className="kpi-icon kpi-green"><CheckSquare size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Present Days (14d)</div>
            <div className="kpi-value">{m.presentDaysRecent ?? 0}</div>
            <div className="kpi-hint">Recent attendance</div>
          </div>
          <div className="kpi-icon kpi-blue"><Inbox size={20} /></div>
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><Wrench size={18} color="#ffffff" /> Assigned Duties</div>
            <Link to="/my-tasks?category=duty" className="btn btn-ghost btn-sm">Update Duties</Link>
          </div>
          <div className="activity-list">
            {duties.length === 0 ? (
              <div className="form-hint">No duties assigned right now.</div>
            ) : duties.slice(0, 6).map((t) => (
              <div key={t._id} className="activity-item">
                <div>
                  <div style={{ fontWeight: 600 }}>{t.title}</div>
                  <div className="form-hint">Due {formatDate(t.dueDate)} · {t.progress}% complete</div>
                </div>
                <span className={getStatusBadgeClass(t.status)}>{t.status.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div className="card-title"><CheckSquare size={18} color="#e5e5e5" /> Quick Actions</div>
          </div>
          <div className="quick-actions-grid">
            <Link to="/my-attendance" className="quick-action-tile"><Clock size={15} color="#ffffff" /> My Attendance</Link>
            <Link to="/my-tasks?category=duty" className="quick-action-tile"><Wrench size={15} color="#e5e5e5" /> Assigned Duties</Link>
            <Link to="/employee/requests" className="quick-action-tile"><Inbox size={15} color="#d4d4d4" /> My Requests</Link>
            <Link to="/profile" className="quick-action-tile"><User size={15} color="#ffffff" /> My Profile</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
