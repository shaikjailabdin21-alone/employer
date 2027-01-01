import { useState, useEffect, useMemo } from 'react';
import { Plus, Network, UserPlus, UserMinus, History, Edit3 } from 'lucide-react';
import { teamService } from '../../services/teamService';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function Teams({
  embedded = false,
  teamsProp,
  departmentsProp,
  employeesProp,
  loadingProp,
  onRefreshRefs,
} = {}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();
  const [localTeams, setLocalTeams] = useState([]);
  const [localDepartments, setLocalDepartments] = useState([]);
  const [localEmployees, setLocalEmployees] = useState([]);
  const [localLoading, setLocalLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const teams = teamsProp !== undefined ? teamsProp : localTeams;
  const departments = departmentsProp !== undefined ? departmentsProp : localDepartments;
  const activeDepartments = useMemo(() => departments.filter((d) => d.status !== 'archived'), [departments]);
  const employees = employeesProp !== undefined ? employeesProp : localEmployees;
  const hasAllRefs = teamsProp !== undefined && departmentsProp !== undefined && employeesProp !== undefined;
  const loading = loadingProp !== undefined ? loadingProp : (hasAllRefs ? false : localLoading);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', departmentId: '', teamLeaderId: '', status: 'active' });
  const [assignModal, setAssignModal] = useState(null);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [historyTeam, setHistoryTeam] = useState(null);
  const stepUp = useStepUpAction(addToast);

  const load = async () => {
    if (hasAllRefs) {
      await onRefreshRefs?.();
      return;
    }
    setLocalLoading(true);
    try {
      const [tms, depts, emps] = await Promise.all([
        teamsProp === undefined ? teamService.list(true) : Promise.resolve(null),
        departmentsProp === undefined ? teamService.listDepartments() : Promise.resolve(null),
        employeesProp === undefined ? employeeService.list({ view: 'current' }) : Promise.resolve(null),
      ]);
      if (tms) setLocalTeams(tms);
      if (depts) setLocalDepartments(depts);
      if (emps) setLocalEmployees(emps);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLocalLoading(false);
    }
  };

  useEffect(() => {
    if (!hasAllRefs) {
      load();
    } else {
      setLocalLoading(false);
    }
  }, [hasAllRefs]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (!q) return true;
      return [t.name, t.code, t.department?.name, t.teamLeader?.fullName, t.teamLeader?.employeeId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [teams, search, statusFilter]);

  const executeSave = async (stepUpAuth) => {
    if (editing) {
      await teamService.update(editing._id, form, stepUpAuth);
      addToast('Team updated.', 'success');
    } else {
      await teamService.create(form, stepUpAuth);
      addToast('Team created.', 'success');
    }
    setModalOpen(false);
    setEditing(null);
    load();
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      const res = await teamService.assignMember(assignModal._id, selectedEmpId);
      addToast(res.message, 'success');
      setAssignModal(null);
      setSelectedEmpId('');
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRemoveMember = async (teamId, employeeId) => {
    try {
      await teamService.removeMember(teamId, employeeId, 'reassigned_or_removed');
      addToast('Member removed from active team. History preserved.', 'success');
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const createButton = isAdmin ? (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        setEditing(null);
        setForm({ name: '', code: '', description: '', departmentId: activeDepartments[0]?._id || '', teamLeaderId: '', status: 'active' });
        setModalOpen(true);
      }}
    >
      <Plus size={16} /> New Team
    </button>
  ) : null;

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Teams</h1>
            <p className="page-description">One primary team per employee, active Team Leader assignments, and preserved historical membership.</p>
          </div>
          {createButton}
        </div>
      )}

      <div className="glass-card" style={{ marginBottom: 18, paddingBottom: 4 }}>
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search team, code, department, leader..."
          filters={[
            {
              id: 'status',
              label: 'Team status',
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
          countLabel={`${filteredTeams.length} team${filteredTeams.length === 1 ? '' : 's'}`}
          rightSlot={embedded ? createButton : null}
        />
      </div>

      {loading ? (
        <Loader label="Loading teams..." />
      ) : filteredTeams.length === 0 ? (
        <div className="glass-card empty-state">
          <Network size={36} opacity={0.4} />
          <div>{teams.length === 0 ? 'No teams created yet.' : 'No teams match your current filters.'}</div>
        </div>
      ) : (
        <div className="grid-2">
          {filteredTeams.map((t) => (
            <div key={t._id} className="glass-card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <Network size={18} color="#22d3ee" /> {t.name}
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-cyan)' }}>{t.code}</span>
                  </div>
                  <div className="card-subtitle">{t.department?.name || 'Dept'} · {(t.members || []).length} active member(s)</div>
                </div>
                <span className={getStatusBadgeClass(t.status)}>{t.status}</span>
              </div>

              <div className="activity-item" style={{ marginBottom: 12 }}>
                <div>
                  <div className="form-hint">Team Leader</div>
                  <div style={{ fontWeight: 600 }}>{t.teamLeader ? `${t.teamLeader.fullName} (${t.teamLeader.employeeId})` : 'Unassigned'}</div>
                </div>
                <span className="badge badge-purple">Leader</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14, maxHeight: 200, overflowY: 'auto' }}>
                {(t.members || []).map((m) => (
                  <div key={m._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', borderRadius: 8, background: 'rgba(7,14,32,0.55)' }}>
                    <span style={{ fontSize: '0.84rem' }}>{m.fullName} <span className="form-hint">({m.employeeId})</span></span>
                    {isAdmin && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleRemoveMember(t._id, m._id)} title="Remove from team">
                        <UserMinus size={14} color="#fda4af" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHistoryTeam(t)}>
                  <History size={14} /> History ({(t.historicalMembers?.length || 0) + (t.formerLeaders?.length || 0)})
                </button>
                {isAdmin && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setAssignModal(t); setSelectedEmpId(''); }}>
                      <UserPlus size={14} /> Assign Member
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditing(t);
                        setForm({
                          name: t.name, code: t.code, description: t.description || '',
                          departmentId: t.department?._id || '', teamLeaderId: t.teamLeader?._id || '', status: t.status,
                        });
                        setModalOpen(true);
                      }}
                    >
                      <Edit3 size={14} /> Edit
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Team */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Team' : 'Create Team'}>
        <form className="form-grid" onSubmit={(e) => { e.preventDefault(); stepUp.requestStepUp(executeSave, 'modify team assignments'); }}>
          <div className="form-group"><label className="form-label">Team Name *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Team Code *</label><input className="form-control mono" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select className="form-control" required value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">Select department...</option>
              {activeDepartments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Team Leader (Active Only)</label>
            <select className="form-control" value={form.teamLeaderId} onChange={(e) => setForm({ ...form, teamLeaderId: e.target.value })}>
              <option value="">Unassigned</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeId})</option>)}
            </select>
          </div>
          <div className="form-group span-2"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save with Step-up</button>
          </div>
        </form>
      </Modal>

      {/* Assign Member */}
      <Modal isOpen={Boolean(assignModal)} onClose={() => setAssignModal(null)} title={`Assign Member to ${assignModal?.name || ''}`} size="sm">
        <div className="alert alert-info">
          Assigning an employee moves them from any previous primary team while preserving historical team records.
        </div>
        <form onSubmit={handleAssign} className="form-grid form-grid-1">
          <div className="form-group">
            <label className="form-label">Select Active Employee</label>
            <select className="form-control" required value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)}>
              <option value="">Choose employee...</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeId}) {e.primaryTeam ? `· Currently: ${e.primaryTeam.name}` : ''}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Assign to Team</button>
        </form>
      </Modal>

      {/* History Modal */}
      <Modal isOpen={Boolean(historyTeam)} onClose={() => setHistoryTeam(null)} title={`Team History: ${historyTeam?.name || ''}`}>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Former Team Leaders</div>
          {(historyTeam?.formerLeaders || []).length === 0 ? <div className="form-hint">None recorded.</div> : (
            <div className="activity-list">
              {historyTeam.formerLeaders.map((fl, i) => (
                <div key={i} className="activity-item">
                  <span>{fl.employee?.fullName || 'Employee'} ({fl.employee?.employeeId || '—'})</span>
                  <span className="form-hint">{formatDate(fl.startedAt)} → {formatDate(fl.endedAt)} · {fl.reason}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Historical Members</div>
          {(historyTeam?.historicalMembers || []).length === 0 ? <div className="form-hint">None recorded.</div> : (
            <div className="activity-list">
              {historyTeam.historicalMembers.map((hm, i) => (
                <div key={i} className="activity-item">
                  <span>{hm.employee?.fullName || 'Employee'} ({hm.roleInTeam})</span>
                  <span className="form-hint">Left {formatDate(hm.leftAt)} · {hm.reason}</span>
                </div>
              ))}
            </div>
          )}
        </div>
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
