import { useState, useEffect, useMemo } from 'react';
import { Award, Download, AlertCircle } from 'lucide-react';
import { certificateService } from '../../services/certificateService';
import { getApiErrorMessage } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate } from '../../utils/formatters';
import DataTable from '../../components/common/DataTable';
import Loader from '../../components/common/Loader';

export default function CertificatesDirectory() {
  const { addToast } = useNotifications();
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await certificateService.list();
      setCerts(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load certificates.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return certs;
    return certs.filter((c) =>
      [c.title, c.issuer, c.notes, c.employee?.fullName, c.employee?.employeeId].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    );
  }, [certs, search]);

  const handleDownload = async (c) => {
    try {
      await certificateService.download(c._id, c.file?.originalName || 'certificate');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'title', label: 'Certificate Name', render: (c) => <div><div style={{ fontWeight: 600 }}>{c.title}</div>{c.notes && <div className="form-hint">{c.notes}</div>}</div> },
    { key: 'issuer', label: 'Issued By' },
    { key: 'employee', label: 'Employee', render: (c) => <span>{c.employee?.fullName || '—'} <span className="form-hint mono">({c.employee?.employeeId || '—'})</span></span> },
    { key: 'createdAt', label: 'Added', render: (c) => formatDate(c.createdAt) },
    {
      key: 'file',
      label: 'Document',
      render: (c) =>
        c.file?.storedName ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownload(c)}>
            <Download size={14} /> Download
          </button>
        ) : (
          <span className="form-hint">None</span>
        ),
    },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Certificate Management</h1>
          <p className="page-description">Company-wide directory of employee certifications and verified attachments.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> {error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      )}

      <div className="glass-card">
        <div className="toolbar">
          <div className="toolbar-group">
            <input className="form-control" style={{ width: 280 }} placeholder="Search certificate, issuer, employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <span className="form-hint">{filtered.length} certificate(s)</span>
        </div>
        {loading ? <Loader label="Loading certificates..." /> : <DataTable columns={columns} data={filtered} emptyTitle="No certificates uploaded yet" icon={<Award size={24} />} />}
      </div>
    </div>
  );
}
