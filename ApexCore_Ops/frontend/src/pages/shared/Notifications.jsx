import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink, MailOpen, RefreshCw, AlertCircle } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import { formatDate, getStatusBadgeClass } from '../../utils/formatters';
import Loader from '../../components/common/Loader';

export default function Notifications() {
  const navigate = useNavigate();
  const { setUnreadCount, addToast } = useNotifications();
  const [items, setItems] = useState([]);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [markingId, setMarkingId] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async (unreadOnly = filterUnread) => {
    setLoading(true);
    setError('');
    try {
      const data = await notificationService.list(unreadOnly);
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [filterUnread, setUnreadCount, addToast]);

  useEffect(() => {
    load(filterUnread);
  }, [filterUnread, load]);

  const handleMarkRead = async (item, openLink = false) => {
    setMarkingId(item._id);
    try {
      if (!item.isRead) {
        const res = await notificationService.markAsRead(item._id);
        setUnreadCount(res.unreadCount);
        setItems((prev) =>
          filterUnread
            ? prev.filter((n) => n._id !== item._id)
            : prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
        );
      }
      if (openLink && item.link && String(item.link).startsWith('/')) {
        navigate(item.link);
      }
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setMarkingId('');
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setItems((prev) => (filterUnread ? [] : prev.map((n) => ({ ...n, isRead: true }))));
      addToast('All notifications marked as read.', 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  const hasUnread = items.some((n) => !n.isRead);

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-description">Deduplicated operational alerts for assignments, approvals, assessments, and security events.</p>
        </div>
        <div className="toolbar-group">
          <div className="tabs">
            <button type="button" className={`tab-btn ${!filterUnread ? 'active' : ''}`} onClick={() => setFilterUnread(false)}>All</button>
            <button type="button" className={`tab-btn ${filterUnread ? 'active' : ''}`} onClick={() => setFilterUnread(true)}>Unread Only</button>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(filterUnread)} disabled={loading} title="Refresh notifications">
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleMarkAll} disabled={markingAll || !hasUnread}>
            <CheckCheck size={15} /> {markingAll ? 'Updating...' : 'Mark All Read'}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={16} /> {error}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(filterUnread)}>Retry</button>
        </div>
      )}

      <div className="glass-card">
        {loading ? (
          <Loader label="Loading notifications..." />
        ) : error && items.length === 0 ? (
          <div className="empty-state">
            <AlertCircle size={34} color="#fb7185" opacity={0.7} />
            <div style={{ fontWeight: 600 }}>Could not load notifications</div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => load(filterUnread)}>Try Again</button>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <Bell size={34} opacity={0.4} />
            <div style={{ fontWeight: 600 }}>You&apos;re all caught up</div>
            <div style={{ fontSize: '0.82rem' }}>{filterUnread ? 'No unread notifications right now.' : 'No notifications in this view.'}</div>
          </div>
        ) : (
          <div className="activity-list">
            {items.map((n) => (
              <div
                key={n._id}
                className="activity-item"
                style={{
                  borderColor: n.isRead ? 'rgba(99, 140, 230, 0.12)' : 'rgba(34, 211, 238, 0.42)',
                  background: n.isRead ? 'rgba(7, 14, 32, 0.5)' : 'rgba(14, 30, 66, 0.78)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span className={getStatusBadgeClass(n.isRead ? 'neutral' : 'info')}>{n.category}</span>
                    {!n.isRead && <span className="badge badge-purple">Unread</span>}
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{formatDate(n.createdAt, true)}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{n.title}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 3 }}>{n.message}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {!n.isRead && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={markingId === n._id}
                      onClick={() => handleMarkRead(n, false)}
                      title="Mark as read"
                    >
                      <MailOpen size={14} />
                    </button>
                  )}
                  {n.link && n.link !== '/notifications' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={markingId === n._id}
                      onClick={() => handleMarkRead(n, true)}
                    >
                      <ExternalLink size={14} /> Open
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
