import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Award,
  Plus,
  Eye,
  Edit3,
  Download,
  Printer,
  Calendar,
  Clock,
  GraduationCap,
  Rocket,
  User,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { opsService } from '../../services/opsService';
import { employeeService } from '../../services/employeeService';
import { teamService } from '../../services/teamService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass, ROLE_LABELS } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

const INTEREST_LEVEL_LABELS = {
  '': 'Not recorded',
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
  very_high: 'Very High',
};

const VISIT_STATUS_LABELS = {
  '': 'Not scheduled',
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  visited: 'Visited',
  joined: 'Joined',
  rescheduled: 'Rescheduled',
  no_show: 'No Show',
  cancelled: 'Cancelled',
};

function computeGrade(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
}

function getVisitBadgeClass(status = '') {
  if (['joined', 'visited', 'confirmed'].includes(status)) return 'badge badge-success';
  if (['scheduled', 'rescheduled'].includes(status)) return 'badge badge-warning';
  if (['no_show', 'cancelled'].includes(status)) return 'badge badge-danger';
  return 'badge badge-neutral';
}

function toInputDate(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function fmtOrMissing(value, fallback = 'Not provided') {
  if (value === null || value === undefined || String(value).trim() === '') {
    return <span className="form-hint" style={{ fontStyle: 'italic' }}>{fallback}</span>;
  }
  return value;
}

function SubjectScoresTable({ scores = [], totalObtained = 0, totalMax = 0, percentage = 0, grade = 'N/A', passed = false, status = 'selected' }) {
  if (scores.length === 0) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <BookOpen size={26} opacity={0.4} />
        <div style={{ fontSize: '0.86rem' }}>No subject-wise marks entered yet for this exam.</div>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            <th>Subject</th>
            <th>Maximum Marks</th>
            <th>Obtained Marks</th>
            <th>Percentage</th>
            <th>Outcome</th>
            <th>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {scores.map((s, idx) => {
            const subMax = Number(s.maxMarks || 0);
            const subObt = Number(s.marksObtained || 0);
            const subPct = typeof s.percentage === 'number'
              ? s.percentage
              : (subMax > 0 ? Math.round((subObt / subMax) * 10000) / 100 : 0);
            const subPass = subObt >= Number(s.passingMarks || 0);
            const label = s.customSubjectLabel ? `${s.subjectName} — ${s.customSubjectLabel}` : s.subjectName;
            return (
              <tr key={idx}>
                <td>
                  <strong>{label}</strong>
                  {s.topic && <div className="form-hint">Topic: {s.topic}</div>}
                </td>
                <td className="tabular">{subMax}</td>
                <td className="tabular"><strong>{subObt}</strong></td>
                <td style={{ minWidth: 130 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
                    <strong style={{ color: 'var(--accent-cyan)' }}>{subPct}%</strong>
                    <span className="form-hint">Pass: {s.passingMarks ?? 0}</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${Math.min(Math.max(subPct, 0), 100)}%` }} />
                  </div>
                </td>
                <td>
                  <span className={`badge ${subPass ? 'badge-success' : 'badge-danger'}`}>
                    {subPass ? 'Pass' : 'Fail'}
                  </span>
                </td>
                <td className="form-hint">{s.remarks || '—'}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr style={{ background: 'rgba(255, 255, 255, 0.08)', fontWeight: 700 }}>
            <td>Total / Overall</td>
            <td className="tabular">{totalMax}</td>
            <td className="tabular">{totalObtained}</td>
            <td style={{ color: 'var(--accent-cyan)' }}>{percentage}%</td>
            <td>
              <span className={`badge ${passed ? 'badge-success' : 'badge-danger'}`}>
                {passed ? 'Pass' : 'Fail'}
              </span>
            </td>
            <td>
              <span className="badge badge-purple" style={{ marginRight: 6 }}>Grade {grade}</span>
              <span className={getStatusBadgeClass(status)}>{status}</span>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default function Results({
  embedded = false,
  testsProp,
  employeesProp,
} = {}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canFilterOrg = user?.role === 'admin' || user?.role === 'hr';
  const { addToast } = useNotifications();

  const [results, setResults] = useState([]);
  const [localTests, setLocalTests] = useState([]);
  const [localEmployees, setLocalEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');

  // Marks entry modal
  const [marksModalOpen, setMarksModalOpen] = useState(false);
  const [testId, setTestId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [scores, setScores] = useState([]);
  const [overallRemarks, setOverallRemarks] = useState('');
  const [publish, setPublish] = useState(true);
  const [savingMarks, setSavingMarks] = useState(false);

  // View Details modal
  const [detailState, setDetailState] = useState(null);
  const [detailTab, setDetailTab] = useState('marks');
  const [detailLoading, setDetailLoading] = useState(false);

  // Interest & Schedule modal (Admin only)
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileEmpId, setProfileEmpId] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [interestForm, setInterestForm] = useState({
    academyInterestPercent: '',
    startupInterestPercent: '',
    interestLevel: '',
    careerPreferences: '',
    areasOfInterest: '',
    notes: '',
  });
  const [scheduleForm, setScheduleForm] = useState({
    expectedVisitDate: '',
    expectedArrivalTime: '',
    actualArrivalDate: '',
    actualArrivalTime: '',
    status: '',
    notes: '',
  });

  const tests = testsProp !== undefined ? testsProp : localTests;
  const employees = employeesProp !== undefined ? employeesProp : localEmployees;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const needTests = testsProp === undefined;
      const needEmployees = isAdmin && employeesProp === undefined;
      const [resList, testList, empList, deptList, teamList] = await Promise.all([
        opsService.listResults(),
        needTests ? opsService.listTests() : Promise.resolve(null),
        needEmployees ? employeeService.list({ view: 'all' }) : Promise.resolve(null),
        canFilterOrg ? teamService.listDepartments(true) : Promise.resolve([]),
        canFilterOrg ? teamService.list(true) : Promise.resolve([]),
      ]);
      setResults(resList);
      if (needTests && testList) setLocalTests(testList);
      if (needEmployees && empList) setLocalEmployees(empList);
      if (canFilterOrg) {
        setDepartments(deptList);
        setTeams(teamList);
      }
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [testsProp, isAdmin, employeesProp, canFilterOrg, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  // Distinct subject options across tests & recorded results
  const subjectOptions = useMemo(() => {
    const set = new Set();
    tests.forEach((t) => (t.subjects || []).forEach((s) => s.name && set.add(s.name)));
    results.forEach((r) => {
      (r.subjectScores || []).forEach((s) => {
        if (s.subjectName) set.add(s.subjectName);
        if (s.customSubjectLabel) set.add(s.customSubjectLabel);
      });
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [tests, results]);

  const filteredResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    return results.filter((r) => {
      const emp = r.employee || {};
      if (statusFilter && r.status !== statusFilter) return false;
      if (outcomeFilter === 'pass' && !((r.subjectScores || []).length > 0 && r.passed)) return false;
      if (outcomeFilter === 'fail' && !((r.subjectScores || []).length > 0 && !r.passed)) return false;
      if (outcomeFilter === 'pending' && (r.subjectScores || []).length > 0) return false;
      if (departmentFilter && String(emp.department?._id || emp.department) !== departmentFilter) return false;
      if (teamFilter && String(emp.primaryTeam?._id || emp.primaryTeam) !== teamFilter) return false;
      if (subjectFilter) {
        const subMatch = [...(r.subjectScores || []), ...(r.selectedSubjects || [])].some(
          (s) => s.subjectName === subjectFilter || s.customSubjectLabel === subjectFilter
        );
        if (!subMatch) return false;
      }
      if (!q) return true;
      return [
        emp.fullName,
        emp.employeeId,
        emp.email,
        emp.designation,
        r.test?.title,
        r.test?.code,
        r.grade,
        emp.department?.name,
        emp.primaryTeam?.name,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [results, search, statusFilter, outcomeFilter, departmentFilter, teamFilter, subjectFilter]);

  // Live KPI metrics derived strictly from filtered MongoDB records
  const kpis = useMemo(() => {
    const graded = filteredResults.filter((r) => (r.subjectScores || []).length > 0);
    const avgPct = graded.length > 0
      ? Math.round((graded.reduce((sum, r) => sum + Number(r.percentage || 0), 0) / graded.length) * 10) / 10
      : null;
    const passedCount = graded.filter((r) => r.passed).length;
    const passRate = graded.length > 0 ? Math.round((passedCount / graded.length) * 1000) / 10 : null;

    const uniqueEmps = new Map();
    filteredResults.forEach((r) => {
      if (r.employee?._id) uniqueEmps.set(String(r.employee._id), r.employee);
    });
    const withInterest = [...uniqueEmps.values()].filter((e) => {
      const i = e.academyStartupInterest;
      return i && (i.academyInterestPercent !== null && i.academyInterestPercent !== undefined
        || i.startupInterestPercent !== null && i.startupInterestPercent !== undefined);
    }).length;

    return {
      totalRecords: filteredResults.length,
      avgPct,
      passRate,
      passedCount,
      gradedCount: graded.length,
      withInterest,
      uniqueEmpCount: uniqueEmps.size,
    };
  }, [filteredResults]);

  // Live marks preview calculations inside Enter / Update Marks modal
  const liveTotals = useMemo(() => {
    if (scores.length === 0) return { obtained: 0, max: 0, percentage: 0, grade: 'N/A', passed: false };
    const obtained = scores.reduce((sum, s) => sum + Math.max(Number(s.marksObtained) || 0, 0), 0);
    const max = scores.reduce((sum, s) => sum + Math.max(Number(s.maxMarks) || 0, 0), 0);
    const percentage = max > 0 ? Math.round((obtained / max) * 10000) / 100 : 0;
    const passed = scores.every((s) => Number(s.marksObtained || 0) >= Number(s.passingMarks || 0));
    return { obtained, max, percentage, grade: computeGrade(percentage), passed };
  }, [scores]);

  const populateScoresForTestAndEmployee = (tId, eId) => {
    const t = tests.find((x) => x._id === tId);
    const existing = results.find((r) => r.test?._id === tId && r.employee?._id === eId);
    if (existing && (existing.subjectScores || []).length > 0) {
      setScores(
        existing.subjectScores.map((s) => ({
          subjectId: s.subjectId,
          subjectName: s.subjectName,
          customSubjectLabel: s.customSubjectLabel || '',
          topic: s.topic || '',
          marksObtained: s.marksObtained,
          maxMarks: s.maxMarks,
          passingMarks: s.passingMarks ?? 0,
          remarks: s.remarks || '',
        }))
      );
      setOverallRemarks(existing.overallRemarks || '');
      setPublish(existing.status === 'published');
      return;
    }
    if (t) {
      setScores(
        (t.subjects || []).map((s) => {
          const prevSel = existing?.selectedSubjects?.find((sel) => sel.subjectId === s._id);
          return {
            subjectId: s._id,
            subjectName: s.name,
            customSubjectLabel: prevSel?.customSubjectLabel || '',
            topic: prevSel?.selectedTopic || s.topics?.[0] || '',
            marksObtained: 0,
            maxMarks: s.maxMarks,
            passingMarks: s.passingMarks,
            remarks: '',
          };
        })
      );
      setOverallRemarks(existing?.overallRemarks || '');
      setPublish(true);
    } else {
      setScores([]);
    }
  };

  const openMarksModal = (presetResult = null) => {
    const tId = presetResult?.test?._id || tests[0]?._id || '';
    const eId = presetResult?.employee?._id || '';
    setTestId(tId);
    setEmployeeId(eId);
    populateScoresForTestAndEmployee(tId, eId);
    setMarksModalOpen(true);
  };

  const handleSaveMarks = async (e) => {
    e.preventDefault();
    setSavingMarks(true);
    try {
      const res = await opsService.saveMarks({
        testId,
        employeeId,
        subjectScores: scores,
        overallRemarks,
        publish,
      });
      addToast(res.message, 'success');
      setMarksModalOpen(false);
      await load();
      if (detailState?.employee?._id === employeeId) {
        openDetails(detailState.result || { employee: { _id: employeeId } }, detailTab);
      }
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingMarks(false);
    }
  };

  const openDetails = async (resultRow, initialTab = 'marks') => {
    const empId = resultRow?.employee?._id;
    setDetailTab(initialTab);
    setDetailState({ result: resultRow, employee: resultRow?.employee || null, history: [] });
    if (!empId) return;
    setDetailLoading(true);
    try {
      const data = await opsService.getEmployeeAssessmentProfile(empId);
      const updatedCurrent = data.results.find((r) => r._id === resultRow._id) || resultRow;
      setDetailState({ result: updatedCurrent, employee: data.employee, history: data.results });
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const fillProfileForm = (emp) => {
    const interest = emp?.academyStartupInterest || {};
    const sched = emp?.visitJoiningSchedule || {};
    setInterestForm({
      academyInterestPercent: interest.academyInterestPercent ?? '',
      startupInterestPercent: interest.startupInterestPercent ?? '',
      interestLevel: interest.interestLevel || '',
      careerPreferences: interest.careerPreferences || '',
      areasOfInterest: Array.isArray(interest.areasOfInterest) ? interest.areasOfInterest.join(', ') : '',
      notes: interest.notes || '',
    });
    setScheduleForm({
      expectedVisitDate: toInputDate(sched.expectedVisitDate),
      expectedArrivalTime: sched.expectedArrivalTime || '',
      actualArrivalDate: toInputDate(sched.actualArrivalDate),
      actualArrivalTime: sched.actualArrivalTime || '',
      status: sched.status || '',
      notes: sched.notes || '',
    });
  };

  const openProfileEditor = (emp = null) => {
    const target = emp || employees[0] || null;
    setProfileEmpId(target?._id || '');
    fillProfileForm(target);
    setProfileModalOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileEmpId) return;
    setSavingProfile(true);
    try {
      const payload = {
        academyStartupInterest: {
          academyInterestPercent: interestForm.academyInterestPercent === '' ? null : Number(interestForm.academyInterestPercent),
          startupInterestPercent: interestForm.startupInterestPercent === '' ? null : Number(interestForm.startupInterestPercent),
          interestLevel: interestForm.interestLevel,
          careerPreferences: interestForm.careerPreferences,
          areasOfInterest: interestForm.areasOfInterest.split(',').map((s) => s.trim()).filter(Boolean),
          notes: interestForm.notes,
        },
        visitJoiningSchedule: {
          expectedVisitDate: scheduleForm.expectedVisitDate || null,
          expectedArrivalTime: scheduleForm.expectedArrivalTime,
          actualArrivalDate: scheduleForm.actualArrivalDate || null,
          actualArrivalTime: scheduleForm.actualArrivalTime,
          status: scheduleForm.status,
          notes: scheduleForm.notes,
        },
      };
      const res = await opsService.updateEmployeeAssessmentProfile(profileEmpId, payload);
      addToast(res.message, 'success');
      setProfileModalOpen(false);
      await load();
      if (detailState?.employee?._id === profileEmpId) {
        setDetailState((prev) => (prev ? { ...prev, employee: res.data.employee } : prev));
      }
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await opsService.exportResultsCsv({
        search: search.trim() || undefined,
        subject: subjectFilter || undefined,
        department: departmentFilter || undefined,
        team: teamFilter || undefined,
        status: statusFilter || undefined,
        resultOutcome: outcomeFilter === 'pass' || outcomeFilter === 'fail' ? outcomeFilter : undefined,
      });
      addToast('Marks & Results exported to CSV.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      key: 'employee',
      label: 'Employee / Student',
      render: (r) => (
        <div>
          <strong>{r.employee?.fullName || '—'}</strong>
          <div className="form-hint">
            <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{r.employee?.employeeId || '—'}</span>
            {r.employee?.designation ? ` · ${r.employee.designation}` : ''}
          </div>
        </div>
      ),
    },
    ...(canFilterOrg
      ? [
          {
            key: 'org',
            label: 'Dept / Team',
            render: (r) => (
              <div>
                <div style={{ fontSize: '0.84rem' }}>{r.employee?.department?.name || '—'}</div>
                <div className="form-hint">{r.employee?.primaryTeam?.name || 'Unassigned'}</div>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'test',
      label: 'Exam',
      render: (r) => (
        <div>
          <strong>{r.test?.title || '—'}</strong>
          <div className="form-hint">Week {r.test?.weekNumber} · {r.test?.code}</div>
        </div>
      ),
    },
    {
      key: 'subjects',
      label: 'Subject-wise Marks',
      render: (r) =>
        (r.subjectScores || []).length === 0 ? (
          <span className="form-hint" style={{ fontStyle: 'italic' }}>Pending marks</span>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 165 }}>
            {r.subjectScores.slice(0, 3).map((s, idx) => (
              <div key={idx} style={{ fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{s.customSubjectLabel || s.subjectName}</span>
                <span className="tabular" style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
                  {s.marksObtained}/{s.maxMarks} ({s.percentage}%)
                </span>
              </div>
            ))}
            {r.subjectScores.length > 3 && (
              <span className="form-hint">+{r.subjectScores.length - 3} more subject(s)</span>
            )}
          </div>
        ),
    },
    {
      key: 'score',
      label: 'Total / %',
      render: (r) =>
        (r.subjectScores || []).length === 0 ? (
          <span className="form-hint">—</span>
        ) : (
          <div>
            <div className="tabular" style={{ fontWeight: 700 }}>{r.totalObtained} / {r.totalMax}</div>
            <div style={{ color: 'var(--accent-cyan)', fontWeight: 700, fontSize: '0.82rem' }}>{r.percentage}%</div>
          </div>
        ),
    },
    {
      key: 'gradeStatus',
      label: 'Grade / Status',
      render: (r) => {
        const hasScores = (r.subjectScores || []).length > 0;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {hasScores && <span className="badge badge-purple">{r.grade}</span>}
              {hasScores && (
                <span className={`badge ${r.passed ? 'badge-success' : 'badge-danger'}`}>
                  {r.passed ? 'Pass' : 'Fail'}
                </span>
              )}
            </div>
            <span className={getStatusBadgeClass(r.status)}>{r.status}</span>
          </div>
        );
      },
    },
    ...(canFilterOrg
      ? [
          {
            key: 'interest',
            label: 'Academy / Startup',
            render: (r) => {
              const i = r.employee?.academyStartupInterest;
              const hasA = i?.academyInterestPercent !== null && i?.academyInterestPercent !== undefined;
              const hasS = i?.startupInterestPercent !== null && i?.startupInterestPercent !== undefined;
              if (!hasA && !hasS) {
                return <span className="badge badge-neutral" style={{ fontStyle: 'italic' }}>Not recorded</span>;
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="badge badge-info">Academy: {hasA ? `${i.academyInterestPercent}%` : 'N/A'}</span>
                  <span className="badge badge-purple">Startup: {hasS ? `${i.startupInterestPercent}%` : 'N/A'}</span>
                </div>
              );
            },
          },
          {
            key: 'visit',
            label: 'Visit / Joining',
            render: (r) => {
              const sc = r.employee?.visitJoiningSchedule;
              if (!sc || (!sc.status && !sc.expectedVisitDate && !sc.actualArrivalDate)) {
                return <span className="badge badge-neutral" style={{ fontStyle: 'italic' }}>Not scheduled</span>;
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span className={getVisitBadgeClass(sc.status)}>{VISIT_STATUS_LABELS[sc.status] || 'Scheduled'}</span>
                  <span className="form-hint">
                    {sc.actualArrivalDate
                      ? `Arr: ${formatDate(sc.actualArrivalDate)}`
                      : sc.expectedVisitDate
                      ? `Exp: ${formatDate(sc.expectedVisitDate)}`
                      : ''}
                  </span>
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetails(r, 'marks')}>
            <Eye size={14} /> View
          </button>
          {isAdmin && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openMarksModal(r)} title="Edit Marks">
              <Edit3 size={14} /> Marks
            </button>
          )}
        </div>
      ),
    },
  ];

  const headerButtons = (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {canFilterOrg && (
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()} title="Print view">
            <Printer size={15} /> Print
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv} disabled={exporting}>
            <Download size={15} /> {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </>
      )}
      {isAdmin && (
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openProfileEditor()}>
            <Sparkles size={15} /> Interest / Schedule
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openMarksModal()}>
            <Plus size={15} /> Enter / Update Marks
          </button>
        </>
      )}
    </div>
  );

  const detailEmp = detailState?.employee;
  const detailRes = detailState?.result;
  const detailInterest = detailEmp?.academyStartupInterest || {};
  const detailSchedule = detailEmp?.visitJoiningSchedule || {};
  const hasAcademyPct = detailInterest.academyInterestPercent !== null && detailInterest.academyInterestPercent !== undefined;
  const hasStartupPct = detailInterest.startupInterestPercent !== null && detailInterest.startupInterestPercent !== undefined;

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Marks &amp; Results</h1>
            <p className="page-description">
              {isAdmin
                ? 'Subject-wise marks, automatic grading, Academy & Startup interests, complete employee/student profiles, and visit/joining schedules.'
                : user?.role === 'team_leader'
                ? 'Authorized read-only view of your assigned team members’ published assessment results.'
                : 'Company-wide authorized read-only view of marks, results, interests, and joining schedules.'}
            </p>
          </div>
          {headerButtons}
        </div>
      )}

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Results Shown</div>
            <div className="kpi-value">{kpis.totalRecords}</div>
            <div className="kpi-hint">{kpis.gradedCount} graded · {kpis.totalRecords - kpis.gradedCount} pending</div>
          </div>
          <div className="kpi-icon kpi-cyan"><Award size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Average Score</div>
            <div className="kpi-value">{kpis.avgPct !== null ? `${kpis.avgPct}%` : '—'}</div>
            <div className="kpi-hint">Across graded exams</div>
          </div>
          <div className="kpi-icon kpi-purple"><BookOpen size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pass Rate</div>
            <div className="kpi-value">{kpis.passRate !== null ? `${kpis.passRate}%` : '—'}</div>
            <div className="kpi-hint">{kpis.passedCount} passed of {kpis.gradedCount}</div>
          </div>
          <div className="kpi-icon kpi-green"><CheckCircle2 size={20} /></div>
        </div>
        {canFilterOrg && (
          <div className="kpi-card">
            <div>
              <div className="kpi-label">Interest Recorded</div>
              <div className="kpi-value">{kpis.withInterest} / {kpis.uniqueEmpCount}</div>
              <div className="kpi-hint">Employees with Academy/Startup %</div>
            </div>
            <div className="kpi-icon kpi-blue"><Rocket size={20} /></div>
          </div>
        )}
      </div>

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search name, ID, email, exam..."
          filters={[
            {
              id: 'subject',
              label: 'Subject filter',
              value: subjectFilter,
              onChange: setSubjectFilter,
              width: 160,
              options: [
                { value: '', label: 'All Subjects' },
                ...subjectOptions.map((s) => ({ value: s, label: s })),
              ],
            },
            ...(canFilterOrg
              ? [
                  {
                    id: 'department',
                    label: 'Department filter',
                    value: departmentFilter,
                    onChange: setDepartmentFilter,
                    width: 165,
                    options: [
                      { value: '', label: 'All Departments' },
                      ...departments.map((d) => ({ value: d._id, label: d.name })),
                    ],
                  },
                  {
                    id: 'team',
                    label: 'Team filter',
                    value: teamFilter,
                    onChange: setTeamFilter,
                    width: 155,
                    options: [
                      { value: '', label: 'All Teams' },
                      ...teams.map((t) => ({ value: t._id, label: t.name })),
                    ],
                  },
                ]
              : []),
            {
              id: 'status',
              label: 'Publication status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 155,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'selected', label: 'Selected' },
                { value: 'pending', label: 'Pending' },
                { value: 'graded', label: 'Graded' },
                { value: 'published', label: 'Published' },
              ],
            },
            {
              id: 'outcome',
              label: 'Result outcome',
              value: outcomeFilter,
              onChange: setOutcomeFilter,
              width: 145,
              options: [
                { value: '', label: 'All Outcomes' },
                { value: 'pass', label: 'Pass' },
                { value: 'fail', label: 'Fail' },
                { value: 'pending', label: 'No Marks' },
              ],
            },
          ]}
          countLabel={`${filteredResults.length} record${filteredResults.length === 1 ? '' : 's'}`}
          rightSlot={embedded ? headerButtons : null}
        />

        {loading ? (
          <Loader label="Loading marks and results..." />
        ) : (
          <DataTable
            columns={columns}
            data={filteredResults}
            emptyTitle="No marks or results found"
            emptySubtitle={isAdmin ? 'Click "Enter / Update Marks" or "Interest / Schedule" to record details.' : 'Try adjusting your filters.'}
          />
        )}
      </div>

      {/* View Complete Details Modal */}
      <Modal
        isOpen={Boolean(detailState)}
        onClose={() => setDetailState(null)}
        title={`${detailEmp?.fullName || 'Employee'} (${detailEmp?.employeeId || '—'})`}
        size="lg"
        icon={<User size={18} color="#ffffff" />}
      >
        {detailLoading ? (
          <Loader label="Loading complete details..." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div className="tabs">
                <button type="button" className={`tab-btn ${detailTab === 'marks' ? 'active' : ''}`} onClick={() => setDetailTab('marks')}>
                  Subject Marks &amp; History
                </button>
                <button type="button" className={`tab-btn ${detailTab === 'profile' ? 'active' : ''}`} onClick={() => setDetailTab('profile')}>
                  Complete Profile
                </button>
                {canFilterOrg && (
                  <>
                    <button type="button" className={`tab-btn ${detailTab === 'interest' ? 'active' : ''}`} onClick={() => setDetailTab('interest')}>
                      Academy &amp; Startup
                    </button>
                    <button type="button" className={`tab-btn ${detailTab === 'schedule' ? 'active' : ''}`} onClick={() => setDetailTab('schedule')}>
                      Visit &amp; Joining
                    </button>
                  </>
                )}
              </div>

              {isAdmin && detailEmp && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {detailRes && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setDetailState(null); openMarksModal(detailRes); }}>
                      <Edit3 size={14} /> Edit Marks
                    </button>
                  )}
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openProfileEditor(detailEmp)}>
                    <Sparkles size={14} /> Edit Interest / Schedule
                  </button>
                </div>
              )}
            </div>

            {detailTab === 'marks' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {detailRes && (
                  <>
                    <div className="activity-item" style={{ flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <div className="form-hint">Selected Weekly Exam</div>
                        <strong>{detailRes.test?.title || '—'} ({detailRes.test?.code || '—'})</strong>
                        <div className="form-hint">Week {detailRes.test?.weekNumber} · {formatDate(detailRes.test?.testDate)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="badge badge-info">Total: {detailRes.totalObtained}/{detailRes.totalMax}</span>
                        <span className="badge badge-purple">{detailRes.percentage}% · Grade {detailRes.grade}</span>
                        <span className={getStatusBadgeClass(detailRes.status)}>{detailRes.status}</span>
                      </div>
                    </div>

                    <SubjectScoresTable
                      scores={detailRes.subjectScores || []}
                      totalObtained={detailRes.totalObtained}
                      totalMax={detailRes.totalMax}
                      percentage={detailRes.percentage}
                      grade={detailRes.grade}
                      passed={detailRes.passed}
                      status={detailRes.status}
                    />

                    {detailRes.overallRemarks && (
                      <div className="alert alert-info" style={{ marginBottom: 0 }}>
                        <span><strong>Overall Remarks:</strong> {detailRes.overallRemarks}</span>
                      </div>
                    )}
                  </>
                )}

                {detailState?.history?.length > 1 && (
                  <div>
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>All Recorded Exams ({detailState.history.length})</div>
                    <div className="activity-list">
                      {detailState.history.map((h) => (
                        <div key={h._id} className="activity-item">
                          <div>
                            <strong>{h.test?.title || 'Exam'}</strong> <span className="mono form-hint">({h.test?.code})</span>
                            <div className="form-hint">Week {h.test?.weekNumber} · {formatDate(h.updatedAt)}</div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span className="tabular">{h.totalObtained}/{h.totalMax} ({h.percentage}%)</span>
                            <span className="badge badge-purple">{h.grade}</span>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetailState((p) => ({ ...p, result: h }))}>
                              View
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {detailTab === 'profile' && detailEmp && (
              <div className="glass-card" style={{ padding: 18 }}>
                <div className="form-grid" style={{ gap: 16 }}>
                  <div><div className="form-hint">Full Name</div><strong>{detailEmp.fullName}</strong></div>
                  <div><div className="form-hint">Employee / Student ID</div><strong className="mono" style={{ color: 'var(--accent-cyan)' }}>{detailEmp.employeeId}</strong></div>
                  <div><div className="form-hint">Email</div><div>{canFilterOrg ? fmtOrMissing(detailEmp.email) : <span className="form-hint">Restricted</span>}</div></div>
                  <div><div className="form-hint">Phone Number</div><div>{canFilterOrg ? fmtOrMissing(detailEmp.phone) : <span className="form-hint">Restricted</span>}</div></div>
                  <div><div className="form-hint">Role / Designation</div><div>{fmtOrMissing(detailEmp.designation)}</div></div>
                  <div><div className="form-hint">Department</div><div>{fmtOrMissing(detailEmp.department?.name, 'Unassigned')}</div></div>
                  <div><div className="form-hint">Primary Team</div><div>{fmtOrMissing(detailEmp.primaryTeam?.name, 'Unassigned')}</div></div>
                  <div><div className="form-hint">Joining Date</div><div>{detailEmp.joiningDate ? formatDate(detailEmp.joiningDate) : fmtOrMissing('')}</div></div>
                  <div><div className="form-hint">Current Status</div><div><span className={getStatusBadgeClass(detailEmp.employmentStatus)}>{detailEmp.employmentStatus?.replace('_', ' ') || 'Active'}</span></div></div>
                  {canFilterOrg && (
                    <>
                      <div><div className="form-hint">Account Role</div><div>{detailEmp.user?.role ? <span className="badge badge-purple">{ROLE_LABELS[detailEmp.user.role] || detailEmp.user.role}</span> : fmtOrMissing('')}</div></div>
                      <div><div className="form-hint">Username</div><div className="mono">{detailEmp.user?.username ? `@${detailEmp.user.username}` : fmtOrMissing('')}</div></div>
                      <div><div className="form-hint">Account Status</div><div>{detailEmp.user?.accountStatus ? <span className={getStatusBadgeClass(detailEmp.user.accountStatus)}>{detailEmp.user.accountStatus}</span> : fmtOrMissing('')}</div></div>
                      <div style={{ gridColumn: '1 / -1' }}><div className="form-hint">Address</div><div>{fmtOrMissing(detailEmp.address)}</div></div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <div className="form-hint" style={{ marginBottom: 4 }}>Skills</div>
                        {(detailEmp.skills || []).length > 0 ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {detailEmp.skills.map((sk, i) => <span key={i} className="badge badge-info">{sk}</span>)}
                          </div>
                        ) : fmtOrMissing('', 'No skills listed')}
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <div className="form-hint">Emergency Contact</div>
                        <div>
                          {detailEmp.emergencyContact?.name
                            ? `${detailEmp.emergencyContact.name}${detailEmp.emergencyContact.relation ? ` (${detailEmp.emergencyContact.relation})` : ''}${detailEmp.emergencyContact.phone ? ` · ${detailEmp.emergencyContact.phone}` : ''}`
                            : fmtOrMissing('')}
                        </div>
                      </div>
                      {isAdmin && detailEmp.notes && (
                        <div style={{ gridColumn: '1 / -1' }}>
                          <div className="form-hint">Internal Admin Notes</div>
                          <p style={{ fontSize: '0.88rem', whiteSpace: 'pre-wrap' }}>{detailEmp.notes}</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'interest' && canFilterOrg && (
              <div className="glass-card" style={{ padding: 18 }}>
                {!hasAcademyPct && !hasStartupPct && !detailInterest.interestLevel && !detailInterest.careerPreferences && !(detailInterest.areasOfInterest?.length) && !detailInterest.notes ? (
                  <div className="alert alert-warning" style={{ marginBottom: 14 }}>
                    <span>No Academy or Startup interest details have been recorded yet for this employee/student.</span>
                  </div>
                ) : null}

                <div className="grid-2" style={{ marginBottom: 16 }}>
                  <div className="activity-item" style={{ flexDirection: 'column', gap: 8, alignItems: 'stretch' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        <GraduationCap size={17} color="#ffffff" /> Interest in Academy
                      </span>
                      <strong style={{ color: 'var(--accent-cyan)' }}>
                        {hasAcademyPct ? `${detailInterest.academyInterestPercent}%` : 'Not recorded'}
                      </strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${hasAcademyPct ? detailInterest.academyInterestPercent : 0}%` }} />
                    </div>
                  </div>

                  <div className="activity-item" style={{ flexDirection: 'column', gap: 8, alignItems: 'stretch' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        <Rocket size={17} color="#e5e5e5" /> Interest in Startup
                      </span>
                      <strong style={{ color: '#e5e5e5' }}>
                        {hasStartupPct ? `${detailInterest.startupInterestPercent}%` : 'Not recorded'}
                      </strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${hasStartupPct ? detailInterest.startupInterestPercent : 0}%`, background: 'linear-gradient(90deg, #a3a3a3, #ffffff)' }} />
                    </div>
                  </div>
                </div>

                <div className="form-grid" style={{ gap: 14 }}>
                  <div>
                    <div className="form-hint">Interest Level</div>
                    <div>{detailInterest.interestLevel ? <span className="badge badge-info">{INTEREST_LEVEL_LABELS[detailInterest.interestLevel]}</span> : fmtOrMissing('', 'Not recorded')}</div>
                  </div>
                  <div>
                    <div className="form-hint">Last Updated</div>
                    <div>{detailInterest.updatedAt ? formatDate(detailInterest.updatedAt, true) : fmtOrMissing('', 'Never')}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="form-hint">Career Preferences</div>
                    <div>{fmtOrMissing(detailInterest.careerPreferences, 'Not recorded')}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="form-hint" style={{ marginBottom: 4 }}>Areas of Interest</div>
                    {(detailInterest.areasOfInterest || []).length > 0 ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {detailInterest.areasOfInterest.map((a, i) => <span key={i} className="badge badge-purple">{a}</span>)}
                      </div>
                    ) : fmtOrMissing('', 'Not recorded')}
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="form-hint">Interest Notes</div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{fmtOrMissing(detailInterest.notes, 'No notes recorded')}</div>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'schedule' && canFilterOrg && (
              <div className="glass-card" style={{ padding: 18 }}>
                {!detailSchedule.status && !detailSchedule.expectedVisitDate && !detailSchedule.actualArrivalDate ? (
                  <div className="alert alert-warning" style={{ marginBottom: 14 }}>
                    <span>No visit or joining schedule has been recorded yet for this employee/student.</span>
                  </div>
                ) : null}

                <div className="form-grid" style={{ gap: 16 }}>
                  <div>
                    <div className="form-hint" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Calendar size={14} /> Expected Visit Date</div>
                    <strong>{detailSchedule.expectedVisitDate ? formatDate(detailSchedule.expectedVisitDate) : fmtOrMissing('', 'Not scheduled')}</strong>
                  </div>
                  <div>
                    <div className="form-hint" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Clock size={14} /> Expected Arrival Time</div>
                    <strong>{fmtOrMissing(detailSchedule.expectedArrivalTime, 'Not specified')}</strong>
                  </div>
                  <div>
                    <div className="form-hint" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Calendar size={14} /> Actual Arrival Date</div>
                    <strong>{detailSchedule.actualArrivalDate ? formatDate(detailSchedule.actualArrivalDate) : fmtOrMissing('', 'Not arrived yet')}</strong>
                  </div>
                  <div>
                    <div className="form-hint" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Clock size={14} /> Actual Arrival Time</div>
                    <strong>{fmtOrMissing(detailSchedule.actualArrivalTime, 'Not recorded')}</strong>
                  </div>
                  <div>
                    <div className="form-hint">Visit / Joining Status</div>
                    <div>
                      <span className={getVisitBadgeClass(detailSchedule.status)}>
                        {VISIT_STATUS_LABELS[detailSchedule.status] || 'Not scheduled'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="form-hint">Last Updated</div>
                    <div>{detailSchedule.updatedAt ? formatDate(detailSchedule.updatedAt, true) : fmtOrMissing('', 'Never')}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="form-hint">Additional Notes</div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{fmtOrMissing(detailSchedule.notes, 'No additional notes')}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Admin: Enter / Update Marks Modal */}
      <Modal
        isOpen={marksModalOpen}
        onClose={() => setMarksModalOpen(false)}
        title="Enter & Update Subject-wise Marks"
        size="lg"
        icon={<Award size={18} color="#e5e5e5" />}
      >
        <form onSubmit={handleSaveMarks} className="form-grid">
          <div className="form-group">
            <label className="form-label">Weekly Exam *</label>
            <select
              className="form-control"
              required
              value={testId}
              onChange={(e) => {
                setTestId(e.target.value);
                populateScoresForTestAndEmployee(e.target.value, employeeId);
              }}
            >
              <option value="">Choose exam...</option>
              {tests.map((t) => <option key={t._id} value={t._id}>{t.title} ({t.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Employee / Student *</label>
            <select
              className="form-control"
              required
              value={employeeId}
              onChange={(e) => {
                setEmployeeId(e.target.value);
                populateScoresForTestAndEmployee(testId, e.target.value);
              }}
            >
              <option value="">Choose employee/student...</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.fullName} ({emp.employeeId})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group span-2">
            <label className="form-label">Subject-wise Marks (Live Auto-Calculation)</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {scores.map((s, idx) => {
                const subMax = Math.max(Number(s.maxMarks) || 1, 1);
                const subPct = Math.round((Math.max(Number(s.marksObtained) || 0, 0) / subMax) * 10000) / 100;
                const subPass = Number(s.marksObtained || 0) >= Number(s.passingMarks || 0);
                return (
                  <div key={idx} className="activity-item" style={{ flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ minWidth: 150 }}>
                      <strong>{s.customSubjectLabel ? `${s.subjectName} — ${s.customSubjectLabel}` : s.subjectName}</strong>
                      <div className="form-hint">Max {s.maxMarks} · Pass {s.passingMarks}</div>
                    </div>
                    <input className="form-control" style={{ maxWidth: 150 }} placeholder="Topic" value={s.topic} onChange={(e) => setScores((p) => p.map((x, i) => (i === idx ? { ...x, topic: e.target.value } : x)))} />
                    <input type="number" min={0} max={s.maxMarks} step="any" className="form-control" style={{ maxWidth: 96 }} value={s.marksObtained} onChange={(e) => setScores((p) => p.map((x, i) => (i === idx ? { ...x, marksObtained: Number(e.target.value) } : x)))} />
                    <div style={{ minWidth: 86, fontSize: '0.8rem', fontWeight: 700, color: subPass ? '#ffffff' : '#a3a3a3' }}>
                      {subPct}% {subPass ? <CheckCircle2 size={13} style={{ verticalAlign: 'middle' }} /> : <XCircle size={13} style={{ verticalAlign: 'middle' }} />}
                    </div>
                    <input className="form-control" style={{ flex: 1, minWidth: 120 }} placeholder="Remarks" value={s.remarks} onChange={(e) => setScores((p) => p.map((x, i) => (i === idx ? { ...x, remarks: e.target.value } : x)))} />
                  </div>
                );
              })}
            </div>

            {scores.length > 0 && (
              <div className="activity-item" style={{ marginTop: 12, justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderColor: 'rgba(255,255,255,0.36)' }}>
                <div><strong>Total:</strong> <span className="tabular">{liveTotals.obtained} / {liveTotals.max}</span></div>
                <div><strong>Overall:</strong> <span style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{liveTotals.percentage}%</span></div>
                <span className="badge badge-purple">Grade {liveTotals.grade}</span>
                <span className={`badge ${liveTotals.passed ? 'badge-success' : 'badge-danger'}`}>
                  {liveTotals.passed ? 'Pass' : 'Fail'}
                </span>
              </div>
            )}
          </div>

          <div className="form-group span-2">
            <label className="form-label">Overall Remarks</label>
            <input className="form-control" value={overallRemarks} onChange={(e) => setOverallRemarks(e.target.value)} />
          </div>

          <div className="form-group span-2" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish immediately &amp; notify employee
            </label>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setMarksModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={savingMarks}>
                {savingMarks ? 'Saving...' : 'Save Marks'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Admin: Update Academy/Startup Interest & Visit/Joining Schedule Modal */}
      <Modal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="Academy/Startup Interest & Visit/Joining Schedule"
        size="lg"
        icon={<Sparkles size={18} color="#ffffff" />}
      >
        <form onSubmit={handleSaveProfile} className="form-grid">
          <div className="form-group span-2">
            <label className="form-label">Employee / Student Record *</label>
            <select
              className="form-control"
              required
              value={profileEmpId}
              onChange={(e) => {
                const selected = employees.find((x) => x._id === e.target.value);
                setProfileEmpId(e.target.value);
                fillProfileForm(selected);
              }}
            >
              <option value="">Choose employee/student...</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.fullName} ({emp.employeeId}) — {emp.designation}
                </option>
              ))}
            </select>
            <span className="form-hint">Reuses the existing employee/student profile — no duplicate records are created. Leave blank for fields not yet known.</span>
          </div>

          <div className="form-group span-2" style={{ paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent-cyan)' }}>
              <GraduationCap size={16} /> Academy &amp; Startup Interest Details
            </strong>
          </div>

          <div className="form-group">
            <label className="form-label">Interest in Academy (%)</label>
            <input type="number" min={0} max={100} step="any" className="form-control" placeholder="Blank = Not recorded" value={interestForm.academyInterestPercent} onChange={(e) => setInterestForm({ ...interestForm, academyInterestPercent: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Interest in Startup (%)</label>
            <input type="number" min={0} max={100} step="any" className="form-control" placeholder="Blank = Not recorded" value={interestForm.startupInterestPercent} onChange={(e) => setInterestForm({ ...interestForm, startupInterestPercent: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Interest Level</label>
            <select className="form-control" value={interestForm.interestLevel} onChange={(e) => setInterestForm({ ...interestForm, interestLevel: e.target.value })}>
              <option value="">Not recorded</option>
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="high">High</option>
              <option value="very_high">Very High</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Areas of Interest (comma separated)</label>
            <input className="form-control" placeholder="AI, Full-Stack, UI/UX, Product" value={interestForm.areasOfInterest} onChange={(e) => setInterestForm({ ...interestForm, areasOfInterest: e.target.value })} />
          </div>
          <div className="form-group span-2">
            <label className="form-label">Career Preferences</label>
            <input className="form-control" placeholder="e.g., Full-stack startup product engineering, mentorship track..." value={interestForm.careerPreferences} onChange={(e) => setInterestForm({ ...interestForm, careerPreferences: e.target.value })} />
          </div>
          <div className="form-group span-2">
            <label className="form-label">Interest Notes</label>
            <textarea className="form-control" rows={2} placeholder="Additional observations..." value={interestForm.notes} onChange={(e) => setInterestForm({ ...interestForm, notes: e.target.value })} />
          </div>

          <div className="form-group span-2" style={{ paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#e5e5e5' }}>
              <Calendar size={16} /> Visit / Joining Schedule
            </strong>
          </div>

          <div className="form-group">
            <label className="form-label">Expected Visit Date</label>
            <input type="date" className="form-control" value={scheduleForm.expectedVisitDate} onChange={(e) => setScheduleForm({ ...scheduleForm, expectedVisitDate: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Expected Arrival Time</label>
            <input type="time" className="form-control" value={scheduleForm.expectedArrivalTime} onChange={(e) => setScheduleForm({ ...scheduleForm, expectedArrivalTime: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Actual Arrival Date</label>
            <input type="date" className="form-control" value={scheduleForm.actualArrivalDate} onChange={(e) => setScheduleForm({ ...scheduleForm, actualArrivalDate: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Actual Arrival Time</label>
            <input type="time" className="form-control" value={scheduleForm.actualArrivalTime} onChange={(e) => setScheduleForm({ ...scheduleForm, actualArrivalTime: e.target.value })} />
          </div>
          <div className="form-group span-2">
            <label className="form-label">Visit / Joining Status</label>
            <select className="form-control" value={scheduleForm.status} onChange={(e) => setScheduleForm({ ...scheduleForm, status: e.target.value })}>
              <option value="">Not scheduled</option>
              <option value="scheduled">Scheduled</option>
              <option value="confirmed">Confirmed</option>
              <option value="visited">Visited</option>
              <option value="joined">Joined</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="no_show">No Show</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="form-group span-2">
            <label className="form-label">Additional Schedule Notes</label>
            <textarea className="form-control" rows={2} placeholder="Campus arrival instructions, rescheduling reasons, onboarding notes..." value={scheduleForm.notes} onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })} />
          </div>

          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setProfileModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={savingProfile || !profileEmpId}>
              {savingProfile ? 'Saving...' : 'Save Interest & Schedule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
