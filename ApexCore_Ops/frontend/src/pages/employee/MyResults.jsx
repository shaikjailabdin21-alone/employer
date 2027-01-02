import { useState, useEffect } from 'react';
import { Award, CheckSquare, Eye, GraduationCap, Rocket, Calendar } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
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

export default function MyResults() {
  const { addToast } = useNotifications();
  const [tests, setTests] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTest, setActiveTest] = useState(null);
  const [selectedMap, setSelectedMap] = useState({});
  const [detailResult, setDetailResult] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [t, r] = await Promise.all([opsService.listTests(), opsService.listResults()]);
      setTests(t);
      setResults(r);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openSelection = (test) => {
    const existing = results.find((r) => r.test?._id === test._id);
    const map = {};
    (test.subjects || []).forEach((s) => {
      const prev = existing?.selectedSubjects?.find((x) => x.subjectId === s._id);
      map[s._id] = {
        checked: Boolean(prev),
        subjectId: s._id,
        subjectName: s.name,
        isEditableOther: s.isEditableOther,
        selectedTopic: prev?.selectedTopic || s.topics?.[0] || '',
        customSubjectLabel: prev?.customSubjectLabel || '',
      };
    });
    setSelectedMap(map);
    setActiveTest(test);
  };

  const handleSaveSubjects = async (e) => {
    e.preventDefault();
    const chosen = Object.values(selectedMap).filter((s) => s.checked);
    if (chosen.length === 0) {
      addToast('Select at least one subject.', 'error');
      return;
    }
    try {
      await opsService.selectSubjects({
        testId: activeTest._id,
        selectedSubjects: chosen.map(({ subjectId, selectedTopic, customSubjectLabel }) => ({
          subjectId,
          selectedTopic,
          customSubjectLabel,
        })),
      });
      addToast('Subject selection saved.', 'success');
      setActiveTest(null);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'test', label: 'Assessment', render: (r) => <div><strong>{r.test?.title || '—'}</strong><div className="form-hint">Week {r.test?.weekNumber} · {r.test?.code}</div></div> },
    { key: 'marks', label: 'Score', render: (r) => (r.status === 'published' ? <span className="tabular">{r.totalObtained} / {r.totalMax}</span> : <span className="form-hint">Pending grading</span>) },
    { key: 'percentage', label: 'Percentage', render: (r) => (r.status === 'published' ? <strong style={{ color: 'var(--accent-cyan)' }}>{r.percentage}%</strong> : '—') },
    { key: 'grade', label: 'Grade', render: (r) => (r.status === 'published' ? <span className="badge badge-purple">{r.grade}</span> : '—') },
    { key: 'status', label: 'Status', render: (r) => <span className={getStatusBadgeClass(r.status)}>{r.status}</span> },
    { key: 'updatedAt', label: 'Updated', render: (r) => formatDate(r.updatedAt) },
    {
      key: 'actions',
      label: 'Details',
      render: (r) => (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailResult(r)}>
          <Eye size={14} /> View
        </button>
      ),
    },
  ];

  const myProfile = results[0]?.employee || null;
  const myInterest = myProfile?.academyStartupInterest || {};
  const mySchedule = myProfile?.visitJoiningSchedule || {};
  const hasAcademy = myInterest.academyInterestPercent !== null && myInterest.academyInterestPercent !== undefined;
  const hasStartup = myInterest.startupInterestPercent !== null && myInterest.startupInterestPercent !== undefined;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Weekly Exams &amp; My Results</h1>
          <p className="page-description">Select your weekly exam subjects and view your personal subject-wise marks, grades, and onboarding details.</p>
        </div>
      </div>

      {loading ? (
        <Loader label="Loading exams and results..." />
      ) : (
        <>
          <div className="glass-card" style={{ marginBottom: 18 }}>
            <div className="card-header">
              <div className="card-title"><CheckSquare size={18} color="#ffffff" /> Published Weekly Exams</div>
            </div>
            {tests.length === 0 ? (
              <div className="form-hint">No published weekly exams assigned to you right now.</div>
            ) : (
              <div className="grid-2" style={{ marginBottom: 0 }}>
                {tests.map((t) => (
                  <div key={t._id} className="activity-item" style={{ flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                      <div>
                        <strong>{t.title}</strong>
                        <div className="form-hint">Week {t.weekNumber} · {formatDate(t.testDate)}</div>
                      </div>
                      <span className="badge badge-info">{t.code}</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openSelection(t)}>
                      Select Subjects &amp; Topics
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card" style={{ marginBottom: myProfile ? 18 : 0 }}>
            <div className="card-header">
              <div className="card-title"><Award size={18} color="#e5e5e5" /> My Result History</div>
            </div>
            <DataTable columns={columns} data={results} emptyTitle="No exam results yet" />
          </div>

          {myProfile && (
            <div className="grid-2">
              <div className="glass-card">
                <div className="card-header">
                  <div className="card-title"><GraduationCap size={18} color="#ffffff" /> My Academy &amp; Startup Interest</div>
                </div>
                {!hasAcademy && !hasStartup && !myInterest.interestLevel && !myInterest.careerPreferences ? (
                  <div className="form-hint">Not recorded by Administrator yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="activity-item">
                      <span><GraduationCap size={14} style={{ verticalAlign: 'middle' }} /> Academy Interest</span>
                      <strong style={{ color: 'var(--accent-cyan)' }}>{hasAcademy ? `${myInterest.academyInterestPercent}%` : 'Not recorded'}</strong>
                    </div>
                    <div className="activity-item">
                      <span><Rocket size={14} style={{ verticalAlign: 'middle' }} /> Startup Interest</span>
                      <strong style={{ color: '#e5e5e5' }}>{hasStartup ? `${myInterest.startupInterestPercent}%` : 'Not recorded'}</strong>
                    </div>
                    <div className="activity-item">
                      <span>Interest Level</span>
                      <span className="badge badge-info">{INTEREST_LEVEL_LABELS[myInterest.interestLevel || '']}</span>
                    </div>
                    {myInterest.careerPreferences && (
                      <div>
                        <div className="form-hint">Career Preferences</div>
                        <div style={{ fontSize: '0.88rem' }}>{myInterest.careerPreferences}</div>
                      </div>
                    )}
                    {(myInterest.areasOfInterest || []).length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {myInterest.areasOfInterest.map((a, i) => <span key={i} className="badge badge-purple">{a}</span>)}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="glass-card">
                <div className="card-header">
                  <div className="card-title"><Calendar size={18} color="#e5e5e5" /> My Visit / Joining Schedule</div>
                </div>
                {!mySchedule.status && !mySchedule.expectedVisitDate && !mySchedule.actualArrivalDate ? (
                  <div className="form-hint">Not scheduled yet.</div>
                ) : (
                  <div className="form-grid" style={{ gap: 14 }}>
                    <div><div className="form-hint">Expected Visit Date</div><strong>{mySchedule.expectedVisitDate ? formatDate(mySchedule.expectedVisitDate) : 'Not scheduled'}</strong></div>
                    <div><div className="form-hint">Expected Arrival Time</div><strong>{mySchedule.expectedArrivalTime || 'Not specified'}</strong></div>
                    <div><div className="form-hint">Actual Arrival Date</div><strong>{mySchedule.actualArrivalDate ? formatDate(mySchedule.actualArrivalDate) : 'Not recorded'}</strong></div>
                    <div><div className="form-hint">Actual Arrival Time</div><strong>{mySchedule.actualArrivalTime || 'Not recorded'}</strong></div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <div className="form-hint">Status</div>
                      <span className="badge badge-info">{VISIT_STATUS_LABELS[mySchedule.status || '']}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <Modal isOpen={Boolean(activeTest)} onClose={() => setActiveTest(null)} title={`Select Subjects: ${activeTest?.title || ''}`}>
        <form onSubmit={handleSaveSubjects} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(activeTest?.subjects || []).map((s) => {
            const entry = selectedMap[s._id] || {};
            return (
              <div key={s._id} className="activity-item" style={{ flexDirection: 'column', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                  <input type="checkbox" checked={Boolean(entry.checked)} onChange={(e) => setSelectedMap((p) => ({ ...p, [s._id]: { ...p[s._id], checked: e.target.checked } }))} />
                  {s.name} <span className="form-hint">(Max {s.maxMarks})</span>
                </label>
                {entry.checked && (
                  <div className="form-grid" style={{ width: '100%' }}>
                    {s.isEditableOther && (
                      <input className="form-control" required placeholder="Specify custom subject label..." value={entry.customSubjectLabel || ''} onChange={(e) => setSelectedMap((p) => ({ ...p, [s._id]: { ...p[s._id], customSubjectLabel: e.target.value } }))} />
                    )}
                    {s.topics?.length > 0 ? (
                      <select className="form-control" value={entry.selectedTopic || ''} onChange={(e) => setSelectedMap((p) => ({ ...p, [s._id]: { ...p[s._id], selectedTopic: e.target.value } }))}>
                        {s.topics.map((top) => <option key={top} value={top}>{top}</option>)}
                      </select>
                    ) : (
                      <input className="form-control" placeholder="Topic (optional)" value={entry.selectedTopic || ''} onChange={(e) => setSelectedMap((p) => ({ ...p, [s._id]: { ...p[s._id], selectedTopic: e.target.value } }))} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setActiveTest(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Selection</button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(detailResult)}
        onClose={() => setDetailResult(null)}
        title={`Subject-wise Marks: ${detailResult?.test?.title || ''}`}
        size="lg"
        icon={<Award size={18} color="#e5e5e5" />}
      >
        {detailResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {detailResult.status !== 'published' ? (
              <div className="alert alert-info">Marks for this exam have not been published yet.</div>
            ) : (
              <>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Max Marks</th>
                        <th>Obtained</th>
                        <th>Percentage</th>
                        <th>Status</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detailResult.subjectScores || []).map((s, idx) => {
                        const subPass = Number(s.marksObtained || 0) >= Number(s.passingMarks || 0);
                        return (
                          <tr key={idx}>
                            <td><strong>{s.customSubjectLabel || s.subjectName}</strong>{s.topic ? <div className="form-hint">{s.topic}</div> : null}</td>
                            <td className="tabular">{s.maxMarks}</td>
                            <td className="tabular"><strong>{s.marksObtained}</strong></td>
                            <td style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{s.percentage}%</td>
                            <td><span className={`badge ${subPass ? 'badge-success' : 'badge-danger'}`}>{subPass ? 'Pass' : 'Fail'}</span></td>
                            <td className="form-hint">{s.remarks || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ fontWeight: 700, background: 'rgba(255, 255, 255, 0.08)' }}>
                        <td>Total / Overall</td>
                        <td className="tabular">{detailResult.totalMax}</td>
                        <td className="tabular">{detailResult.totalObtained}</td>
                        <td style={{ color: 'var(--accent-cyan)' }}>{detailResult.percentage}%</td>
                        <td><span className={`badge ${detailResult.passed ? 'badge-success' : 'badge-danger'}`}>{detailResult.passed ? 'Pass' : 'Fail'}</span></td>
                        <td><span className="badge badge-purple">Grade {detailResult.grade}</span></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                {detailResult.overallRemarks && (
                  <div className="alert alert-info" style={{ marginBottom: 0 }}>
                    <span><strong>Remarks:</strong> {detailResult.overallRemarks}</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
