import { useState, useEffect, useMemo } from 'react';
import { Plus, Building2, Edit3 } from 'lucide-react';
import { teamService } from '../../services/teamService';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { getStatusBadgeClass } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function Departments({
  embedded = false,
  departmentsProp,
  employeesProp,
  loadingProp,
  onRefreshRefs,
} = {}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();
  const [localDepartments, setLocalDepartments] = useState([]);
  const [localEmployees, setLocalEmployees] = useState([]);
  const [localLoading, setLocalLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', headId: '', status: 'active' });
  const stepUp = useStepUpAction(addToast);

  const departments = departmentsProp !== undefined ? departmentsProp : localDepartments;
  const employees = employeesProp !== undefined ? employeesProp : localEmployees;
  const loading = loadingProp !== undefined ? loadingProp : (departmentsProp === undefined || employeesProp === undefined ? localLoading : false);

  const load = async () => {
    if (departmentsProp !== undefined && employeesProp !== undefined) {
      await onRefreshRefs?.();
      return;
    }
    setLocalLoading(true);
    try {
      const [depts, emps] = await Promise.all([
        departmentsProp === undefined ? teamService.listDepartments(true) : Promise.resolve(null),
        employeesProp === undefined ? employeeService.list({ view: 'current' }) : Promise.resolve(null),
      ]);
      if (depts) setLocalDepartments(depts);
      if (emps) setLocalEmployees(emps);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLocalLoading(false);
    }
  };

  useEffect(() => {
    if (departmentsProp === undefined || employeesProp === undefined) {
      load();
    } else {
      setLocalLoading(false);
    }
  }, [departmentsProp === undefined, employeesProp === undefined]);

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter((d) => {
      if (statusFilter && d.status !== statusFilter) return false;
      if (!q) return true;
      return [d.name, d.code, d.description, d.head?.fullName, d.head?.employeeId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [departments, search, statusFilter]);

  const executeSave = async (stepUpAuth) => {
    if (editing) {
      await teamService.updateDepartment(editing._id, form, stepUpAuth);
      addToast('Department updated.', 'success');
    } else {
      await teamService.createDepartment(form, stepUpAuth);
      addToast('Department created.', 'success');
    }
    setModalOpen(false);
    setEditing(null);
    load();
  };

  const columns = [
    { key: 'code', label: 'Code', render: (d) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{d.code}</span> },
    { key: 'name', label: 'Department Name', render: (d) => <strong>{d.name}</strong> },
    { key: 'head', label: 'Head', render: (d) => d.head ? `${d.head.fullName} (${d.head.employeeId})` : <span className="form-hint">Unassigned</span> },
    { key: 'activeEmployeeCount', label: 'Active Employees' },
    { key: 'activeTeamCount', label: 'Active Teams' },
    { key: 'status', label: 'Status', render: (d) => <span className={getStatusBadgeClass(d.status)}>{d.status}</span> },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (d) => (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditing(d);
                  setForm({ name: d.name, code: d.code, description: d.description || '', headId: d.head?._id || '', status: d.status });
                  setModalOpen(true);
                }}
              >
                <Edit3 size={14} /> Edit
              </button>
            ),
          },
        ]
      : []),
  ];

  const createButton = isAdmin ? (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        setEditing(null);
        setForm({ name: '', code: '', description: '', headId: '', status: 'active' });
        setModalOpen(true);
      }}
    >
      <Plus size={16} /> New Department
    </button>
  ) : null;

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Departments</h1>
            <p className="page-description">Organizational departments and active headcount breakdown.</p>
          </div>
          {createButton}
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search name, code, head..."
          filters={[
            {
              id: 'status',
              label: 'Department status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 160,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'archived', label: 'Archived' },
              ],
            },
          ]}
          countLabel={`${filteredDepartments.length} department${filteredDepartments.length === 1 ? '' : 's'}`}
          rightSlot={embedded ? createButton : null}
        />

        {loading ? <Loader label="Loading departments..." /> : <DataTable columns={columns} data={filteredDepartments} emptyTitle="No departments found" />}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Department' : 'Create Department'} icon={<Building2 size={18} color="#ffffff" />}>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            stepUp.requestStepUp(executeSave, 'modify department configuration');
          }}
        >
          <div className="form-group"><label className="form-label">Name *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Code *</label><input className="form-control mono" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
          <div className="form-group">
            <label className="form-label">Department Head</label>
            <select className="form-control" value={form.headId} onChange={(e) => setForm({ ...form, headId: e.target.value })}>
              <option value="">Unassigned</option>
              {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.fullName} ({emp.employeeId})</option>)}
            </select>
          </div>
          {editing && (
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          )}
          <div className="form-group span-2"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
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
