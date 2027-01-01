import { Inbox } from 'lucide-react';

export default function DataTable({
  columns = [],
  data = [],
  emptyTitle = 'No records found',
  emptySubtitle = 'There are no records matching your current view.',
  keyField = '_id',
}) {
  if (!data || data.length === 0) {
    return (
      <div className="empty-state">
        <Inbox size={36} opacity={0.45} />
        <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{emptyTitle}</div>
        <div style={{ fontSize: '0.82rem' }}>{emptySubtitle}</div>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key || col.label}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr key={row[keyField] || idx}>
              {columns.map((col) => (
                <td key={col.key || col.label}>
                  {col.render ? col.render(row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
