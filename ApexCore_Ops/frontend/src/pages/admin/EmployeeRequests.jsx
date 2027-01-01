import { useState, useEffect, useMemo } from 'react';
import { UserCheck, UserX, RefreshCw } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { teamService } from '../../services/teamService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function EmployeeRequests({
  embedded = false,
  departmentsProp,
  teamsProp,
  onRefreshRefs,
} = {}) {
  const { addToast } = useNotifications();
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [registrations, setRegistrations] = useState([]);
  const [localDepartments, setLocalDepartments] = useState([]);
  const [localTeams, setLocalTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  const departments = departmentsProp !== undefined ? departmentsProp : localDepartments;
  const teams = teamsProp !== undefined ? teamsProp : localTeams;

  const [approveTarget, setApproveTarget] = useState(null);
  const [approveForm, setApproveForm] = useState({
    employeeId: '',
    departmentId: '',
    designation: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    teamId: '',
    phone: '',
    role: 'employee',
  });

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const stepUp = useStepUpAction(addToast);

  const load = async (status = tab) => {
    setLoading(true);
    try {
      const needDepts = departmentsProp === undefined;
      const needTeams = teamsProp === undefined;
      const [regs, depts, tms] = await Promise.all([
        employeeService.getRegistrations(status),
        needDepts ? teamService.listDepartments() : Promise.resolve(null),
        needTeams ? teamService.list() : Promise.resolve(null),
      ]);
      setRegistrations(regs);
      if (needDepts && depts) setLocalDepartments(depts);
      if (needTeams && tms) setLocalTeams(tms);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(tab);
  }, [tab]);

  const filteredRegistrations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter((r) =>
      [r.name, r.email, r.username, r.approvalStatus, r.rejectionReason]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [registrations, search]);

  const executeApprove = async (stepUpAuth) => {
    const res = await employeeService.approveRegistration(approveTarget._id, approveForm, stepUpAuth);
    addToast(res.message, 'success');
    setApproveTarget(null);
    onRefreshRefs?.();
    load(tab);
  };

  const executeReject = async (stepUpAuth) => {
    const res = await employeeService.rejectRegistration(rejectTarget._id, rejectReason, stepUpAuth);
    addToast(res.message, 'success');
    setRejectTarget(null);
    setRejectReason('');
    load(tab);
  };

  const columns = [
    { key: 'name', label: 'Applicant', render: (r) => <div><strong>{r.name}</strong><div className="form-hint">@{r.username}</div></div> },
    { key: 'email', label: 'Email' },
    { key: 'approvalStatus', label: 'Status', render: (r) => <span className={getStatusBadgeClass(r.approvalStatus)}>{r.approvalStatus}</span> },
    { key: 'createdAt', label: 'Registered', render: (r) => formatDate(r.createdAt, true) },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) =>
        r.approvalStatus === 'pending' ? (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-success btn-sm"
              title="Approve & assign Employee ID"
              onClick={() => {
                setApproveTarget(r);
                setApproveForm({
                  employeeId: '',
                  departmentId: departments[0]?._id || '',
                  designation: '',
                  joiningDate: new Date().toISOString().slice(0, 10),
                  teamId: '',
                  phone: '',
                  role: 'employee',
                });
              }}
            >
              <UserCheck size={14} /> Approve
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setRejectTarget(r)}>
              <UserX size={14} /> Reject
            </button>
          </div>
        ) : (
          <span className="form-hint">{r.rejectionReason || 'Reviewed'}</span>
        ),
    },
  ];

  const refreshButton = (
    <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(tab)}>
      <RefreshCw size={15} /> Refresh
    </button>
  );

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Employee Registration Queue</h1>
            <p className="page-description">Review self-registered accounts and assign unique Employee IDs with Step-up Security.</p>
          </div>
          {refreshButton}
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search applicant, email, username..."
          leftSlot={
            <div className="tabs">
              {['pending', 'rejected', 'all'].map((t) => (
                <button key={t} type="button" className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                  {t === 'pending' ? 'Pending Review' : t === 'rejected' ? 'Rejected' : 'All'}
                </button>
              ))}
            </div>
          }
          countLabel={`${filteredRegistrations.length} request${filteredRegistrations.length === 1 ? '' : 's'}`}
          rightSlot={embedded ? refreshButton : null}
        />

        {loading ? (
          <Loader label="Loading registrations..." />
        ) : (
          <DataTable
            columns={columns}
            data={filteredRegistrations}
            emptyTitle="No registration requests"
            emptySubtitle="Self-registered employee accounts appear here after submission."
          />
        )}
      </div>

      <Modal
        isOpen={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={`Approve Registration: ${approveTarget?.name || ''}`}
      >
        <div className="alert alert-info">
          Original self-registered password will be preserved. Step-up verification is required on submit.
        </div>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            stepUp.requestStepUp(executeApprove, 'approve this employee registration');
          }}
        >
          <div className="form-group">
            <label className="form-label">Employee ID *</label>
            <input className="form-control mono" required placeholder="FL-0101" value={approveForm.employeeId} onChange={(e) => setApproveForm({ ...approveForm, employeeId: e.target.value.toUpperCase() })} />
          </div>
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select className="form-control" required value={approveForm.departmentId} onChange={(e) => setApproveForm({ ...approveForm, departmentId: e.target.value })}>
              <option value="">Select department...</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name} ({d.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Designation *</label>
            <input className="form-control" required placeholder="Software Engineer" value={approveForm.designation} onChange={(e) => setApproveForm({ ...approveForm, designation: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Joining Date *</label>
            <input type="date" className="form-control" required value={approveForm.joiningDate} onChange={(e) => setApproveForm({ ...approveForm, joiningDate: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Optional Primary Team</label>
            <select className="form-control" value={approveForm.teamId} onChange={(e) => setApproveForm({ ...approveForm, teamId: e.target.value })}>
              <option value="">No team yet</option>
              {teams.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Assigned Role</label>
            <select className="form-control" value={approveForm.role} onChange={(e) => setApproveForm({ ...approveForm, role: e.target.value })}>
              <option value="employee">Employee</option>
              <option value="team_leader">Team Leader</option>
              <option value="hr">HR (Read-Only)</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="form-group span-2">
            <label className="form-label">Phone (Optional)</label>
            <input className="form-control" value={approveForm.phone} onChange={(e) => setApproveForm({ ...approveForm, phone: e.target.value })} />
          </div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setApproveTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Continue with Step-up</button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Registration: ${rejectTarget?.name || ''}`}
        size="sm"
      >
        <form
          className="form-grid form-grid-1"
          onSubmit={(e) => {
            e.preventDefault();
            stepUp.requestStepUp(executeReject, 'reject this employee registration');
          }}
        >
          <div className="form-group">
            <label className="form-label">Reason (Optional)</label>
            <textarea className="form-control" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Explain why the registration is declined..." />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setRejectTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-danger">Confirm Rejection</button>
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
