import { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, Plus, KeyRound, Copy, AlertCircle } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { getApiErrorMessage } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import { ALL_ROLE_OPTIONS, ROLE_LABELS, formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function UserManagement() {
  const { addToast } = useNotifications();
  const stepUp = useStepUpAction(addToast);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', email: '', username: '', role: 'employee' });
  const [tempPasswordInfo, setTempPasswordInfo] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await employeeService.listUsers();
      setUsers(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load user accounts.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (!q) return true;
      return [u.name, u.email, u.username, u.role].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [users, search, roleFilter]);

  const handleCreate = (e) => {
    e.preventDefault();
    stepUp.requestStepUp(async (stepUpAuth) => {
      const res = await employeeService.createUser(createForm, stepUpAuth);
      setCreateOpen(false);
      setCreateForm({ name: '', email: '', username: '', role: 'employee' });
      setTempPasswordInfo({ email: res.data.user.email, password: res.data.temporaryPassword });
      addToast('User created with temporary password.', 'success');
      await load();
    }, 'create a new user account');
  };

  const handleRoleChange = (userId, nextRole) => {
    stepUp.requestStepUp(async (stepUpAuth) => {
      await employeeService.updateUser(userId, { role: nextRole }, stepUpAuth);
      addToast(`Role updated to ${ROLE_LABELS[nextRole] || nextRole}.`, 'success');
      await load();
    }, 'change a user role');
  };

  const handleToggleActive = (u) => {
    stepUp.requestStepUp(async (stepUpAuth) => {
      await employeeService.updateUser(u._id, { isActive: !u.isActive }, stepUpAuth);
      addToast(`Account ${!u.isActive ? 'enabled' : 'disabled'}.`, 'success');
      await load();
    }, `${!u.isActive ? 'enable' : 'disable'} a user account`);
  };

  const columns = [
    { key: 'name', label: 'User', render: (u) => <div><div style={{ fontWeight: 600 }}>{u.name} {u.isOwner && <span className="badge badge-purple" style={{ marginLeft: 4 }}>Owner</span>}</div><div className="form-hint">{u.email} · @{u.username}</div></div> },
    {
      key: 'role',
      label: 'System Role',
      render: (u) => (
        <select
          className="form-control"
          style={{ width: 175, padding: '6px 10px' }}
          value={u.role}
          disabled={u.isOwner}
          onChange={(e) => handleRoleChange(u._id, e.target.value)}
        >
          {ALL_ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ),
    },
    { key: 'emp', label: 'Employee ID', render: (u) => <span className="mono">{u.employee?.employeeId || '—'}</span> },
    { key: 'status', label: 'Status', render: (u) => <span className={getStatusBadgeClass(u.accountStatus)}>{u.accountStatus}</span> },
    { key: 'lastLogin', label: 'Last Login', render: (u) => formatDate(u.lastLoginAt, true) },
    {
      key: 'actions',
      label: 'Actions',
      render: (u) => (
        <button type="button" className="btn btn-ghost btn-sm" disabled={u.isOwner} onClick={() => handleToggleActive(u)}>
          {u.isActive ? 'Disable' : 'Enable'}
        </button>
      ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">User &amp; Role Management</h1>
          <p className="page-description">Control accounts, assign system roles across all portals, and enforce immediate session revocation on changes.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} /> New User Account
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="glass-card">
        <div className="toolbar">
          <div className="toolbar-group">
            <input className="form-control" style={{ width: 240 }} placeholder="Search name, email, username..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="form-control" style={{ width: 190 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              {ALL_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <span className="form-hint">{filtered.length} account(s)</span>
        </div>

        {loading ? <Loader label="Loading users..." /> : <DataTable columns={columns} data={filtered} emptyTitle="No users found" />}
      </div>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create User Account" icon={<ShieldCheck size={18} color="#ffffff" />}>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group"><label className="form-label">Full Name *</label><input className="form-control" required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Username *</label><input className="form-control mono" required value={createForm.username} onChange={(e) => setCreateForm({ ...createForm, username: e.target.value.toLowerCase() })} /></div>
          <div className="form-group span-2"><label className="form-label">Email *</label><input type="email" className="form-control" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} /></div>
          <div className="form-group span-2">
            <label className="form-label">System Role *</label>
            <select className="form-control" value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}>
              {ALL_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Account</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(tempPasswordInfo)} onClose={() => setTempPasswordInfo(null)} title="One-Time Temporary Password" icon={<KeyRound size={18} color="#ffffff" />}>
        {tempPasswordInfo && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="form-hint">Share this credential securely with <strong>{tempPasswordInfo.email}</strong>. It will only be displayed once and must be changed on first login.</p>
            <div className="secret-box">
              <span>{tempPasswordInfo.password}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => { navigator.clipboard?.writeText(tempPasswordInfo.password); addToast('Copied temporary password.', 'success'); }}
              >
                <Copy size={14} /> Copy
              </button>
            </div>
          </div>
        )}
      </Modal>

      <StepUpModal
        isOpen={stepUp.isOpen}
        onClose={stepUp.closeStepUp}
        onConfirm={stepUp.submitStepUp}
        actionLabel={stepUp.actionLabel}
        loading={stepUp.loading}
        error={stepUp.error}
        remainingAttempts={stepUp.remainingAttempts}
        lockedUntil={stepUp.lockedUntil}
      />
    </div>
  );
}
