import { useState, useEffect } from 'react';
import { History, ShieldCheck, Eye } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function AuditHistory({ embedded = false } = {}) {
  const { addToast } = useNotifications();
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({});
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [loading, setLoading] = useState(true);
  const [integrity, setIntegrity] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await opsService.listAuditLogs({ search: search.trim() || undefined, resourceType: resourceType || undefined, limit: 100 });
      setLogs(res.data.logs);
      setMeta(res.meta || {});
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [resourceType]);

  const handleVerify = async () => {
    try {
      const res = await opsService.verifyAuditIntegrity();
      setIntegrity(res);
      addToast(res.valid ? `Hash chain verified (${res.totalChecked} records).` : `Integrity issue: ${res.reason}`, res.valid ? 'success' : 'error');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'timestamp', label: 'Timestamp', render: (l) => <span className="tabular" style={{ fontSize: '0.8rem' }}>{formatDate(l.timestamp, true)}</span> },
    { key: 'action', label: 'Action', render: (l) => <span className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700, fontSize: '0.78rem' }}>{l.action}</span> },
    { key: 'actorName', label: 'Actor', render: (l) => <div><strong>{l.actorName}</strong><div className="form-hint">{l.actorRole}</div></div> },
    { key: 'resourceType', label: 'Resource' },
    { key: 'description', label: 'Description', render: (l) => <span style={{ fontSize: '0.82rem' }}>{l.description}</span> },
    { key: 'status', label: 'Status', render: (l) => <span className={getStatusBadgeClass(l.status)}>{l.status}</span> },
    {
      key: 'inspect',
      label: 'Details',
      render: (l) => (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(l)}>
          <Eye size={14} /> Inspect
        </button>
      ),
    },
  ];

  const verifyButton = (
    <button type="button" className="btn btn-secondary" onClick={handleVerify}>
      <ShieldCheck size={16} /> Verify Hash Chain
    </button>
  );

  return (
    <div className={embedded ? '' : 'fade-in'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Immutable Audit History</h1>
            <p className="page-description">Append-only, SHA-256 hash-chained record log. Modification and deletion are strictly blocked at schema and API layers.</p>
          </div>
          {verifyButton}
        </div>
      )}

      {integrity && (
        <div className={`alert ${integrity.valid ? 'alert-success' : 'alert-error'}`}>
          <ShieldCheck size={16} />
          <span>
            {integrity.valid
              ? `Integrity intact across ${integrity.totalChecked} append-only audit entry(ies).`
              : `Tamper anomaly detected at record ${integrity.brokenAtId}: ${integrity.reason}`}
          </span>
        </div>
      )}

      <div className="glass-card">
        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          onSearchSubmit={() => load()}
          searchPlaceholder="Search action, actor, description..."
          filters={[
            {
              id: 'resourceType',
              label: 'Resource filter',
              value: resourceType,
              onChange: setResourceType,
              width: 180,
              options: [
                { value: '', label: 'All Resources' },
                ...['Auth', 'User', 'Employee', 'Department', 'Team', 'Project', 'Test', 'Result', 'Policy', 'Request', 'Feedback', 'Security', 'Backup', 'System'].map((r) => ({ value: r, label: r })),
              ],
            },
          ]}
          countLabel={`Total records: ${meta.total ?? logs.length}`}
          rightSlot={embedded ? verifyButton : null}
        />

        {loading ? <Loader label="Loading audit log..." /> : <DataTable columns={columns} data={logs} emptyTitle="No audit logs found" />}
      </div>

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title={`Audit Record: ${selected?.action || ''}`} size="lg" icon={<History size={18} color="#ffffff" />}>
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid">
              <div><div className="form-hint">Actor</div><strong>{selected.actorName} ({selected.actorEmail || selected.actorRole})</strong></div>
              <div><div className="form-hint">Timestamp</div><strong>{formatDate(selected.timestamp, true)}</strong></div>
              <div><div className="form-hint">Entry Hash</div><div className="mono" style={{ fontSize: '0.72rem', wordBreak: 'break-all', color: 'var(--accent-cyan)' }}>{selected.entryHash}</div></div>
              <div><div className="form-hint">Previous Hash</div><div className="mono" style={{ fontSize: '0.72rem', wordBreak: 'break-all', color: 'var(--text-muted)' }}>{selected.previousHash}</div></div>
            </div>
            <div><div className="form-hint">Description</div><p>{selected.description}</p></div>
            {selected.before && (
              <div><div className="form-hint" style={{ marginBottom: 4 }}>Before Snapshot</div><pre style={{ background: '#080808', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: '0.78rem', border: '1px solid var(--border-subtle)' }}>{JSON.stringify(selected.before, null, 2)}</pre></div>
            )}
            {selected.after && (
              <div><div className="form-hint" style={{ marginBottom: 4 }}>After Snapshot</div><pre style={{ background: '#080808', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: '0.78rem', border: '1px solid var(--border-subtle)' }}>{JSON.stringify(selected.after, null, 2)}</pre></div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
