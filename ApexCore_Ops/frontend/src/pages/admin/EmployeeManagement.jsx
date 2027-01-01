import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Edit3, Copy, CheckCircle2, KeyRound } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { teamService } from '../../services/teamService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass, ROLE_LABELS } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function EmployeeManagement({
  embedded = false,
  departmentsProp,
  teamsProp,
  onRefreshRefs,
} = {}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();
  const [params] = useSearchParams();
  const urlSearch = params.get('search') || '';

  const [view, setView] = useState('current');
  const [search, setSearch] = useState(urlSearch);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [employees, setEmployees] = useState([]);
  const [localDepartments, setLocalDepartments] = useState([]);
  const [localTeams, setLocalTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  const departments = departmentsProp !== undefined ? departmentsProp : localDepartments;
  const teams = teamsProp !== undefined ? teamsProp : localTeams;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '', email: '', username: '', role: 'employee', employeeId: '', departmentId: '', designation: '',
    joiningDate: new Date().toISOString().slice(0, 10), teamId: '', phone: '',
  });
  const [tempCred, setTempCred] = useState(null);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const stepUp = useStepUpAction(addToast);

  const load = async (searchOverride) => {
    const query = searchOverride !== undefined ? searchOverride : search;
    setLoading(true);
    try {
      const needDepts = departmentsProp === undefined;
      const needTeams = teamsProp === undefined;
      const [emps, depts, tms] = await Promise.all([
        employeeService.list({
          view,
          search: query.trim() || undefined,
          department: departmentFilter || undefined,
        }),
        needDepts ? teamService.listDepartments() : Promise.resolve(null),
        needTeams ? teamService.list() : Promise.resolve(null),
      ]);
      setEmployees(emps);
      if (needDepts && depts) setLocalDepartments(depts);
      if (needTeams && tms) setLocalTeams(tms);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [view, departmentFilter]);

  const prevUrlSearchRef = useRef(urlSearch);
  useEffect(() => {
    if (urlSearch && urlSearch !== prevUrlSearchRef.current) {
      prevUrlSearchRef.current = urlSearch;
      setSearch(urlSearch);
      load(urlSearch);
    }
  }, [urlSearch]);

  const executeCreate = async (stepUpAuth) => {
    const res = await employeeService.create(createForm, stepUpAuth);
    setCreateOpen(false);
    setTempCred({ email: createForm.email, password: res.data.temporaryPassword });
    addToast('Employee account created. Copy the temporary password now.', 'success');
    onRefreshRefs?.();
    load();
  };

  const executeEdit = async (stepUpAuth) => {
    const res = await employeeService.update(editTarget._id, editForm, stepUpAuth);
    addToast(res.message, 'success');
    setEditTarget(null);
    onRefreshRefs?.();
    load();
  };

  const columns = [
    {
      key: 'employeeId',
      label: 'Employee ID',
      render: (e) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{e.employeeId}</span>,
    },
    {
      key: 'fullName',
      label: 'Employee',
      render: (e) => (
        <div>
          <strong>{e.fullName}</strong>
          <div className="form-hint">{e.email}</div>
        </div>
      ),
    },
    { key: 'department', label: 'Department', render: (e) => e.department?.name || '—' },
    { key: 'designation', label: 'Designation' },
    { key: 'primaryTeam', label: 'Primary Team', render: (e) => e.primaryTeam?.name || <span className="form-hint">Unassigned</span> },
    { key: 'role', label: 'Role', render: (e) => <span className="badge badge-purple">{ROLE_LABELS[e.user?.role] || e.user?.role || '—'}</span> },
    { key: 'employmentStatus', label: 'Status', render: (e) => <span className={getStatusBadgeClass(e.employmentStatus)}>{e.employmentStatus.replace('_', ' ')}</span> },
    { key: 'joiningDate', label: 'Joined', render: (e) => formatDate(e.joiningDate) },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (e) => (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditTarget(e);
                  setEditForm({
                    fullName: e.fullName,
                    phone: e.phone || '',
                    departmentId: e.department?._id || '',
                    designation: e.designation,
                    employmentStatus: e.employmentStatus,
                    role: e.user?.role || 'employee',
                    resignationReason: e.resignationReason || '',
                  });
                }}
              >
                <Edit3 size={14} /> Manage
              </button>
            ),
          },
        ]
      : []),
  ];

  const addButton = isAdmin ? (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        setCreateForm({
          name: '', email: '', username: '', role: 'employee', employeeId: '',
          departmentId: departments[0]?._id || '', designation: '',
          joiningDate: new Date().toISOString().slice(0, 10), teamId: '', phone: '',
        });
        setCreateOpen(true);
      }}
    >
      <Plus size={16} /> Add Employee
    </button>
  ) : null;

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Employee Management</h1>
            <p className="page-description">
              {isAdmin
                ? 'Manage active workforce, former employee historical records, and single-display temporary account creation.'
                : 'Authorized HR read-only directory of current and former company personnel.'}
            </p>
          </div>
          {addButton}
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          onSearchSubmit={() => load()}
          searchPlaceholder="Search name, ID, email..."
          leftSlot={
            <div className="tabs">
              {[
                { id: 'current', label: 'Current Employees' },
                { id: 'former', label: 'Former History' },
                { id: 'all', label: 'All Records' },
              ].map((t) => (
                <button key={t.id} type="button" className={`tab-btn ${view === t.id ? 'active' : ''}`} onClick={() => setView(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          }
          filters={[
            {
              id: 'department',
              label: 'Department filter',
              value: departmentFilter,
              onChange: setDepartmentFilter,
              width: 190,
              options: [
                { value: '', label: 'All Departments' },
                ...departments.map((d) => ({ value: d._id, label: d.name })),
              ],
            },
          ]}
          countLabel={`${employees.length} record${employees.length === 1 ? '' : 's'}`}
          rightSlot={embedded ? addButton : null}
        />

        {loading ? (
          <Loader label="Loading employees..." />
        ) : (
          <DataTable columns={columns} data={employees} emptyTitle="No employees found" />
        )}
      </div>

      {/* Create Employee Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Employee Account" size="lg">
        <div className="alert alert-info">
          A cryptographically random <strong>14-character temporary password</strong> will be generated and displayed once. Mandatory password change applies at first login.
        </div>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            stepUp.requestStepUp(executeCreate, 'create an employee account');
          }}
        >
          <div className="form-group"><label className="form-label">Full Name *</label><input className="form-control" required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Employee ID *</label><input className="form-control mono" required placeholder="FL-0102" value={createForm.employeeId} onChange={(e) => setCreateForm({ ...createForm, employeeId: e.target.value.toUpperCase() })} /></div>
          <div className="form-group"><label className="form-label">Email *</label><input type="email" className="form-control" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Username *</label><input className="form-control" required value={createForm.username} onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select className="form-control" required value={createForm.departmentId} onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })}>
              <option value="">Select department...</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Designation *</label><input className="form-control" required value={createForm.designation} onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Joining Date *</label><input type="date" className="form-control" required value={createForm.joiningDate} onChange={(e) => setCreateForm({ ...createForm, joiningDate: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select className="form-control" value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}>
              <option value="employee">Employee</option>
              <option value="team_leader">Team Leader</option>
              <option value="hr">HR (Read-Only)</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Primary Team (Optional)</label>
            <select className="form-control" value={createForm.teamId} onChange={(e) => setCreateForm({ ...createForm, teamId: e.target.value })}>
              <option value="">Unassigned</option>
              {teams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Phone</label><input className="form-control" value={createForm.phone} onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })} /></div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create with Step-up</button>
          </div>
        </form>
      </Modal>

      {/* One-time temporary password modal */}
      <Modal
        isOpen={Boolean(tempCred)}
        onClose={() => setTempCred(null)}
        title="One-Time Temporary Password"
        size="sm"
        icon={<KeyRound size={18} color="#34d399" />}
      >
        <div className="alert alert-warning">
          <CheckCircle2 size={16} />
          <span>Copy this credential immediately. It is stored only as a bcrypt hash and <strong>cannot be shown again</strong>.</span>
        </div>
        <div className="form-hint" style={{ marginBottom: 6 }}>Account: <strong>{tempCred?.email}</strong></div>
        <div className="secret-box">
          <span>{tempCred?.password}</span>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={() => {
              navigator.clipboard?.writeText(tempCred?.password || '');
              addToast('Copied to clipboard.', 'success');
            }}
          >
            <Copy size={14} /> Copy
          </button>
        </div>
        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={() => setTempCred(null)}>I Have Saved It</button>
        </div>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal isOpen={Boolean(editTarget)} onClose={() => setEditTarget(null)} title={`Manage Employee: ${editTarget?.employeeId || ''}`}>
        {['resigned', 'terminated'].includes(editForm.employmentStatus) && !['resigned', 'terminated'].includes(editTarget?.employmentStatus) && (
          <div className="alert alert-error">
            Marking this employee as <strong>{editForm.employmentStatus}</strong> automatically disables their linked non-Owner account, invalidates active sessions, removes active team/Team Leader assignments, and preserves all historical records.
          </div>
        )}
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            stepUp.requestStepUp(executeEdit, 'modify employee records');
          }}
        >
          <div className="form-group"><label className="form-label">Full Name</label><input className="form-control" value={editForm.fullName || ''} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Designation</label><input className="form-control" value={editForm.designation || ''} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <select className="form-control" value={editForm.departmentId || ''} onChange={(e) => setEditForm({ ...editForm, departmentId: e.target.value })}>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select className="form-control" value={editForm.role || 'employee'} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
              <option value="employee">Employee</option>
              <option value="team_leader">Team Leader</option>
              <option value="hr">HR (Read-Only)</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Employment Status</label>
            <select className="form-control" value={editForm.employmentStatus || 'active'} onChange={(e) => setEditForm({ ...editForm, employmentStatus: e.target.value })}>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="resigned">Resigned (Historical)</option>
              <option value="terminated">Terminated (Historical)</option>
            </select>
          </div>
          <div className="form-group"><label className="form-label">Phone</label><input className="form-control" value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></div>
          {['resigned', 'terminated'].includes(editForm.employmentStatus) && (
            <div className="form-group span-2">
              <label className="form-label">Resignation / Separation Note</label>
              <textarea className="form-control" value={editForm.resignationReason || ''} onChange={(e) => setEditForm({ ...editForm, resignationReason: e.target.value })} />
            </div>
          )}
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setEditTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save with Step-up</button>
          </div>
        </form>
      </Modal>

      <StepUpModal
        isOpen={stepUp.isOpen}
        onClose={stepUp.closeStepUp}
        onVerified={stepUp.handleVerified}
        actionLabel={stepUp.actionLabel}
      />
    </div>
  );
}
