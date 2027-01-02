import { useState, useEffect, useMemo } from 'react';
import { DatabaseBackup, ShieldCheck, Download, RotateCcw, Trash2, Lock, Unlock, Plus } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, formatBytes, getStatusBadgeClass } from '../../utils/formatters';
import { useStepUpAction } from '../../hooks/useStepUpAction';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import StepUpModal from '../../components/common/StepUpModal';
import Loader from '../../components/common/Loader';

export default function BackupRecovery({ embedded = false } = {}) {
  const { addToast } = useNotifications();
  const [backups, setBackups] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [notes, setNotes] = useState('');
  const stepUp = useStepUpAction(addToast);

  const load = async () => {
    setLoading(true);
    try {
      const data = await opsService.listBackups();
      setBackups(data.backups);
      setPolicy(data.policy);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredBackups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return backups.filter((b) => {
      if (statusFilter && b.status !== statusFilter) return false;
      if (!q) return true;
      return [b.backupId, b.triggerType, b.filename, b.notes, b.algorithm]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [backups, search, statusFilter]);

  const handleVerify = async (id) => {
    try {
      const res = await opsService.verifyBackup(id);
      addToast(res.message, 'success');
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
      load();
    }
  };

  const columns = [
    { key: 'backupId', label: 'Backup ID', render: (b) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{b.backupId}</span> },
    { key: 'triggerType', label: 'Type', render: (b) => <span className="badge badge-info">{b.triggerType.replace('_', ' ')}</span> },
    { key: 'sizeBytes', label: 'Size', render: (b) => formatBytes(b.sizeBytes) },
    { key: 'algorithm', label: 'Cipher', render: (b) => <span className="mono" style={{ fontSize: '0.78rem' }}>{b.algorithm.toUpperCase()}</span> },
    { key: 'status', label: 'Status', render: (b) => <span className={getStatusBadgeClass(b.status)}>{b.status}</span> },
    { key: 'createdAt', label: 'Created', render: (b) => formatDate(b.createdAt, true) },
    {
      key: 'actions',
      label: 'Actions',
      render: (b) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleVerify(b._id)} title="Verify Integrity">
            <ShieldCheck size={14} /> Verify
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            title={b.retentionProtected ? 'Unlock Retention' : 'Protect Retention'}
            onClick={() =>
              stepUp.requestStepUp(async (auth) => {
                await opsService.toggleBackupRetention(b._id, !b.retentionProtected, auth);
                addToast('Retention protection updated.', 'success');
                load();
              }, 'toggle backup retention protection')
            }
          >
            {b.retentionProtected ? <Lock size={14} color="#ffffff" /> : <Unlock size={14} />}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              stepUp.requestStepUp(
                (auth) => opsService.downloadBackup(b._id, b.filename, auth),
                `download encrypted backup ${b.backupId}`
              )
            }
          >
            <Download size={14} />
          </button>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={() =>
              stepUp.requestStepUp(async (auth) => {
                const res = await opsService.restoreBackup(b._id, auth);
                addToast(res.message, 'success');
                load();
              }, `restore backup ${b.backupId} (creates safety backup first & preserves Audit History)`)
            }
          >
            <RotateCcw size={14} /> Restore
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() =>
              stepUp.requestStepUp(async (auth) => {
                await opsService.deleteBackup(b._id, auth);
                addToast('Backup deleted.', 'success');
                load();
              }, `delete backup ${b.backupId}`)
            }
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Backup &amp; Recovery</h1>
            <p className="page-description">AES-256-GCM encrypted backups with tamper detection, retention controls, minimum-keep policy, and Audit History preservation.</p>
          </div>
        </div>
      )}

      {policy && (
        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div className="kpi-card"><div><div className="kpi-label">Encryption</div><div className="kpi-value" style={{ fontSize: '1.25rem' }}>{policy.algorithm}</div></div><div className="kpi-icon kpi-cyan"><DatabaseBackup size={19} /></div></div>
          <div className="kpi-card"><div><div className="kpi-label">Minimum Keep</div><div className="kpi-value" style={{ fontSize: '1.5rem' }}>{policy.minKeep}</div></div><div className="kpi-icon kpi-purple"><Lock size={19} /></div></div>
          <div className="kpi-card"><div><div className="kpi-label">Retention Days</div><div className="kpi-value" style={{ fontSize: '1.5rem' }}>{policy.retentionDays}d</div></div><div className="kpi-icon kpi-blue"><ShieldCheck size={19} /></div></div>
          <div className="kpi-card"><div><div className="kpi-label">Scheduler</div><div className="kpi-value" style={{ fontSize: '1.15rem' }}>{policy.scheduleEnabled ? 'Active' : 'Manual'}</div><div className="kpi-hint mono">{policy.cronExpression}</div></div><div className="kpi-icon kpi-green"><RotateCcw size={19} /></div></div>
        </div>
      )}

      <div className="glass-card" style={{ marginBottom: 18 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            stepUp.requestStepUp(async (auth) => {
              const res = await opsService.createBackup({ notes }, auth);
              addToast(res.message, 'success');
              setNotes('');
              load();
            }, 'create an encrypted AES-256-GCM backup');
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
        >
          <input className="form-control" style={{ flex: 1, minWidth: 240 }} placeholder="Optional backup label / note..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button type="submit" className="btn btn-primary">
            <Plus size={16} /> Create Encrypted Backup
          </button>
        </form>
      </div>

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search backup ID, type, filename, note..."
          filters={[
            {
              id: 'status',
              label: 'Backup status',
              value: statusFilter,
              onChange: setStatusFilter,
              width: 165,
              options: [
                { value: '', label: 'All Statuses' },
                { value: 'verified', label: 'Verified' },
                { value: 'created', label: 'Created' },
                { value: 'tampered', label: 'Tampered' },
                { value: 'failed', label: 'Failed' },
              ],
            },
          ]}
          countLabel={`${filteredBackups.length} backup${filteredBackups.length === 1 ? '' : 's'}`}
        />

        {loading ? <Loader label="Loading backups..." /> : <DataTable columns={columns} data={filteredBackups} emptyTitle="No encrypted backups found" />}
      </div>

      <StepUpModal
        isOpen={stepUp.isOpen}
        onClose={stepUp.closeStepUp}
        actionLabel={stepUp.actionLabel}
        onVerified={stepUp.handleVerified}
      />
    </div>
  );
}
