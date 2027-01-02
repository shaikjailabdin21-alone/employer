import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, Search, Bell, ShieldCheck, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { ROLE_LABELS, getInitials } from '../../utils/formatters';

export default function Header({ onMenuToggle }) {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (['admin', 'ceo', 'coo', 'hr'].includes(user?.role)) {
      navigate(`/admin/employees?search=${encodeURIComponent(q)}`);
    } else if (user?.role === 'team_leader') {
      navigate('/team-leader/dashboard');
    } else if (user?.role === 'support_staff') {
      navigate('/my-tasks?category=duty');
    } else {
      navigate('/employee/projects');
    }
    setSearchQuery('');
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="btn btn-ghost btn-icon mobile-menu-btn"
          onClick={onMenuToggle}
          aria-label="Toggle navigation"
        >
          <Menu size={20} />
        </button>

        <Link to="/" className="mobile-header-brand" aria-label="FULLNESS LABS RECORDS">
          <div className="brand-mark" style={{ width: 34, height: 34 }}>
            <img src="/logo.png" alt="FULLNESS LABS RECORDS" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          </div>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
            FULLNESS LABS
          </span>
        </Link>

        <form onSubmit={handleSearch} className="search-box global-search">
          <Search size={16} />
          <input
            type="search"
            className="form-control"
            placeholder="Quick search records..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingTop: 8, paddingBottom: 8 }}
          />
        </form>
      </div>

      <div className="topbar-right">
        {user?.role === 'admin' && (
          <Link to="/admin/security" className="btn btn-ghost btn-sm" title="Security Settings">
            <ShieldCheck size={16} color={user.hasStepUpConfigured ? '#ffffff' : '#a3a3a3'} />
            <span style={{ fontSize: '0.78rem' }}>
              {user.isOwner ? 'Owner' : 'Admin'}
            </span>
          </Link>
        )}

        <Link
          to="/notifications"
          className="btn btn-ghost btn-icon notif-trigger"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={18} />
          {unreadCount > 0 && <span className="notif-dot">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </Link>

        <Link to="/profile" className="btn btn-ghost btn-sm" style={{ gap: 8 }}>
          <div className="avatar-circle" style={{ width: 28, height: 28, fontSize: '0.72rem' }}>
            {getInitials(user?.name)}
          </div>
          <div style={{ textAlign: 'left', lineHeight: 1.15 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              {user?.name || 'User'}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--accent-cyan)' }}>
              {ROLE_LABELS[user?.role] || user?.role}
            </div>
          </div>
          <UserCircle size={15} opacity={0.6} />
        </Link>
      </div>
    </header>
  );
}
