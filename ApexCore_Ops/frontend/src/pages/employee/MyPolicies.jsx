import { useState, useEffect, useMemo } from 'react';
import { FileText, CheckCircle2, Eye, AlertCircle } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import FilterToolbar from '../../components/common/FilterToolbar';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

export default function MyPolicies() {
  const { addToast } = useNotifications();
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [ackFilter, setAckFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [acknowledging, setAcknowledging] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      setPolicies(await opsService.listPolicies());
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setLoadError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredPolicies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return policies.filter((p) => {
      if (ackFilter === 'pending' && p.acknowledgedCurrentVersion) return false;
      if (ackFilter === 'acknowledged' && !p.acknowledgedCurrentVersion) return false;
      if (!q) return true;
      return [p.title, p.code, p.category, p.summary]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [policies, search, ackFilter]);

  const handleAck = async (id) => {
    setAcknowledging(true);
    try {
      const res = await opsService.acknowledgePolicy(id);
      addToast(res.message, 'success');
      setSelected(null);
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setAcknowledging(false);
    }
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Company Policies</h1>
          <p className="page-description">Read active company terms and policies. Updated policy versions require fresh acknowledgement.</p>
        </div>
      </div>

      {loadError && (
        <div className="alert alert-error" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {loadError}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      {!loading && policies.length > 0 && (
        <div className="glass-card" style={{ marginBottom: 18, paddingBottom: 4 }}>
          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search policy title, code, category..."
            filters={[
              {
                id: 'ack',
                label: 'Acknowledgement status',
                value: ackFilter,
                onChange: setAckFilter,
                width: 190,
                options: [
                  { value: '', label: 'All Policies' },
                  { value: 'pending', label: 'Action Required' },
                  { value: 'acknowledged', label: 'Acknowledged' },
                ],
              },
            ]}
            countLabel={`${filteredPolicies.length} polic${filteredPolicies.length === 1 ? 'y' : 'ies'}`}
          />
        </div>
      )}

      {loading ? (
        <Loader label="Loading policies..." />
      ) : loadError && policies.length === 0 ? (
        <div className="glass-card empty-state">
          <AlertCircle size={36} color="#ffffff" opacity={0.75} />
          <div style={{ fontWeight: 600 }}>Could not load company policies</div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Try Again</button>
        </div>
      ) : filteredPolicies.length === 0 ? (
        <div className="glass-card empty-state">
          <FileText size={38} opacity={0.4} />
          <div>{policies.length === 0 ? 'No published policies available yet.' : 'No policies match your filters.'}</div>
        </div>
      ) : (
        <div className="grid-2">
          {filteredPolicies.map((p) => (
            <div key={p._id} className="glass-card">
              <div className="card-header">
                <div>
                  <div className="card-title"><FileText size={18} color="#ffffff" /> {p.title}</div>
                  <div className="card-subtitle mono">{p.code} · Version {p.version} · {p.category}</div>
                </div>
                <span className={`badge ${p.acknowledgedCurrentVersion ? 'badge-success' : 'badge-warning'}`}>
                  {p.acknowledgedCurrentVersion ? 'Acknowledged' : 'Action Required'}
                </span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 14 }}>
                {p.summary || (p.content ? `${p.content.slice(0, 140)}${p.content.length > 140 ? '...' : ''}` : 'No summary provided.')}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="form-hint">
                  {p.acknowledgedCurrentVersion
                    ? `Acknowledged ${formatDate(p.myAcknowledgedAt)}`
                    : `Effective ${formatDate(p.effectiveDate)}`}
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(p)}>
                  <Eye size={14} /> Read Policy
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`${selected?.title || ''} (v${selected?.version || 1})`}
        size="lg"
        footer={
          selected && !selected.acknowledgedCurrentVersion ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
              <button type="button" className="btn btn-primary" disabled={acknowledging} onClick={() => handleAck(selected._id)}>
                <CheckCircle2 size={16} /> {acknowledging ? 'Recording...' : `Acknowledge Version ${selected.version}`}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
          )
        }
      >
        {selected && (
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.75, color: 'var(--text-primary)', fontSize: '0.92rem' }}>
            {selected.content}
          </div>
        )}
      </Modal>
    </div>
  );
}
