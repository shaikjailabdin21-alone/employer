import { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, ClipboardList, CheckCircle2 } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

const emptySubject = () => ({ name: '', topicsText: '', maxMarks: 100, passingMarks: 40, isEditableOther: false });

export default function Tests({
  embedded = false,
  testsProp,
  loadingProp,
  onTestsChange,
} = {}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();
  const [localTests, setLocalTests] = useState([]);
  const [localLoading, setLocalLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '', code: '', weekNumber: 1, year: new Date().getFullYear(),
    testDate: new Date().toISOString().slice(0, 10), description: '', status: 'draft',
    subjects: [emptySubject()],
  });

  const tests = testsProp !== undefined ? testsProp : localTests;
  const loading = loadingProp !== undefined ? loadingProp : (testsProp === undefined ? localLoading : false);

  const load = async () => {
    if (testsProp !== undefined) {
      await onTestsChange?.();
      return;
    }
    setLocalLoading(true);
    try {
      setLocalTests(await opsService.listTests());
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLocalLoading(false);
    }
  };

  useEffect(() => {
    if (testsProp === undefined) {
      load();
    } else {
      setLocalLoading(false);
    }
  }, [testsProp === undefined]);

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (!q) return true;
      return [t.title, t.code, ...(t.subjects || []).map((s) => s.name)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [tests, search, statusFilter]);

  const updateSubject = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        subjects: form.subjects.map((s) => ({
          name: s.name,
          isEditableOther: s.isEditableOther,
          topics: s.topicsText.split(',').map((t) => t.trim()).filter(Boolean),
          maxMarks: Number(s.maxMarks),
          passingMarks: Number(s.passingMarks),
        })),
      };
      await opsService.createTest(payload);
      addToast('Weekly test saved.', 'success');
      setModalOpen(false);
      setForm({
        title: '', code: '', weekNumber: 1, year: new Date().getFullYear(),
        testDate: new Date().toISOString().slice(0, 10), description: '', status: 'draft',
        subjects: [emptySubject()],
      });
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handlePublish = async (id) => {
    try {
      await opsService.updateTest(id, { status: 'published' });
      addToast('Test published and eligible employees notified.', 'success');
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'code', label: 'Code', render: (t) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{t.code}</span> },
    { key: 'title', label: 'Test Title', render: (t) => <div><strong>{t.title}</strong><div className="form-hint">Week {t.weekNumber}, {t.year}</div></div> },
    {
      key: 'subjects',
      label: 'Subjects & Topics',
      render: (t) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(t.subjects || []).map((s, i) => (
            <span key={i} className="badge badge-info">
              {s.name}{s.isEditableOther ? ' (Editable)' : ''} · {s.topics?.length || 0} topic(s)
            </span>
          ))}
        </div>
      ),
    },
    { key: 'testDate', label: 'Date', render: (t) => formatDate(t.testDate) },
    { key: 'status', label: 'Status', render: (t) => <span className={getStatusBadgeClass(t.status)}>{t.status}</span> },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (t) =>
              t.status === 'draft' ? (
                <button type="button" className="btn btn-success btn-sm" onClick={() => handlePublish(t._id)}>
                  <CheckCircle2 size={14} /> Publish
                </button>
              ) : (
                <span className="form-hint">{t.status}</span>
              ),
          },
        ]
      : []),
  ];

  const createButton = isAdmin ? (
    <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
      <Plus size={16} /> New Weekly Test
    </button>
  ) : null;

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Weekly Tests</h1>
            <p className="page-description">Publish multi-subject assessments with per-subject topics and editable Other subject support.</p>
          </div>
          {createButton}
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search test title, code, subject..."
          filters={[
            {
              id: 'status',
              label: 'Test status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 165,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
                { value: 'closed', label: 'Closed' },
              ],
            },
          ]}
          countLabel={`${filteredTests.length} test${filteredTests.length === 1 ? '' : 's'}`}
          rightSlot={embedded ? createButton : null}
        />

        {loading ? <Loader label="Loading tests..." /> : <DataTable columns={columns} data={filteredTests} emptyTitle="No tests found" />}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Weekly Test" size="lg" icon={<ClipboardList size={18} color="#22d3ee" />}>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Weekly Engineering Assessment" /></div>
          <div className="form-group"><label className="form-label">Code *</label><input className="form-control mono" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="TST-W01" /></div>
          <div className="form-group"><label className="form-label">Week #</label><input type="number" min={1} max={53} className="form-control" required value={form.weekNumber} onChange={(e) => setForm({ ...form, weekNumber: Number(e.target.value) })} /></div>
          <div className="form-group"><label className="form-label">Test Date *</label><input type="date" className="form-control" required value={form.testDate} onChange={(e) => setForm({ ...form, testDate: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Initial Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="draft">Draft</option>
              <option value="published">Publish Immediately</option>
            </select>
          </div>
          <div className="form-group"><label className="form-label">Year</label><input type="number" className="form-control" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} /></div>

          <div className="form-group span-2">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="form-label">Subjects &amp; Topics *</label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ ...form, subjects: [...form.subjects, emptySubject()] })}>
                <Plus size={14} /> Add Subject
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {form.subjects.map((s, idx) => (
                <div key={idx} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border-subtle)', background: 'rgba(7,14,32,0.6)' }}>
                  <div className="form-grid" style={{ gap: 10 }}>
                    <input className="form-control" required placeholder="Subject Name (e.g. React, Other)" value={s.name} onChange={(e) => updateSubject(idx, { name: e.target.value })} />
                    <input className="form-control" placeholder="Topics (comma separated)" value={s.topicsText} onChange={(e) => updateSubject(idx, { topicsText: e.target.value })} />
                    <input type="number" min={1} className="form-control" placeholder="Max Marks" value={s.maxMarks} onChange={(e) => updateSubject(idx, { maxMarks: e.target.value })} />
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input type="number" min={0} className="form-control" placeholder="Passing" value={s.passingMarks} onChange={(e) => updateSubject(idx, { passingMarks: e.target.value })} />
                      <label style={{ fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={s.isEditableOther} onChange={(e) => updateSubject(idx, { isEditableOther: e.target.checked })} /> Editable Other
                      </label>
                      {form.subjects.length > 1 && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => setForm({ ...form, subjects: form.subjects.filter((_, i) => i !== idx) })}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-group span-2" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Weekly Test</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
