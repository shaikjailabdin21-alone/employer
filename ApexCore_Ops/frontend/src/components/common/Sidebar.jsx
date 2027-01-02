import { useState, useEffect, useMemo } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getNavigationForRole } from '../../config/navigation';
import { ROLE_LABELS, getInitials } from '../../utils/formatters';

function isItemActive(item, pathname, search, hash) {
  const basePath = item.matchPath || String(item.to || '').split('?')[0].split('#')[0];
  if (pathname !== basePath && !pathname.startsWith(`${basePath}/`)) return false;
  if (item.matchHash) {
    if (!hash) return item.defaultHash === true;
    return hash === item.matchHash;
  }
  if (item.matchTab) {
    const activeTab = new URLSearchParams(search).get('tab');
    if (!activeTab) return item.defaultTab === true;
    return activeTab === item.matchTab;
  }
  return true;
}

function isGroupActive(item, pathname, search, hash) {
  if (!item.children) return false;
  return item.children.some((child) => isItemActive(child, pathname, search, hash));
}

export default function Sidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }) {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = useMemo(
    () => getNavigationForRole(user?.role, unreadCount),
    [user?.role, unreadCount]
  );

  // Track expanded dropdown group IDs and automatically expand active route parent
  const [openGroups, setOpenGroups] = useState({});
  const [tooltip, setTooltip] = useState(null);

  useEffect(() => {
    const activeGroup = navItems.find(
      (item) => item.children && isGroupActive(item, location.pathname, location.search, location.hash)
    );
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
  }, [location.pathname, location.search, location.hash, navItems]);

  useEffect(() => {
    if (!collapsed) setTooltip(null);
  }, [collapsed]);

  const handleToggleGroup = (groupId) => {
    if (collapsed && onToggleCollapse) {
      onToggleCollapse();
      setOpenGroups((prev) => ({ ...prev, [groupId]: true }));
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleLogout = async () => {
    setTooltip(null);
    onClose?.();
    await logout();
    navigate('/login');
  };

  const showTooltip = (e, label) => {
    if (!collapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
  };

  const hideTooltip = () => setTooltip(null);

  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside
        className={`sidebar ${isOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <div className="brand-mark" title="FULLNESS LABS RECORDS">
            <img src="/logo.png" alt="FULLNESS LABS RECORDS" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          </div>
          {!collapsed && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="brand-org">FULLNESS LABS</div>
              <div className="brand-name">RECORDS</div>
            </div>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-icon sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-btn"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            // Section heading (renders subtle divider when collapsed)
            if (item.type === 'section') {
              if (collapsed) {
                return <div key={item.id} className="nav-section-divider" aria-hidden="true" />;
              }
              return (
                <div key={item.id} className="nav-section-label">
                  {item.label}
                </div>
              );
            }

            const Icon = item.icon;

            // Sign Out / Logout action item
            if (item.action === 'logout') {
              return (
                <button
                  key={item.id}
                  type="button"
                  className="nav-link nav-action-btn nav-logout-btn"
                  onClick={handleLogout}
                  onMouseEnter={(e) => showTooltip(e, item.label)}
                  onMouseLeave={hideTooltip}
                  aria-label={item.label}
                >
                  <Icon size={18} />
                  {!collapsed && <span>{item.label}</span>}
                </button>
              );
            }

            // Expandable dropdown group
            if (item.children && item.children.length > 0) {
              const groupActive = isGroupActive(item, location.pathname, location.search, location.hash);
              const isExpanded = !collapsed && Boolean(openGroups[item.id]);

              return (
                <div key={item.id} className="nav-group">
                  <button
                    type="button"
                    className={`nav-link nav-parent ${groupActive ? 'group-active' : ''}`}
                    onClick={() => handleToggleGroup(item.id)}
                    onMouseEnter={(e) => showTooltip(e, item.label)}
                    onMouseLeave={hideTooltip}
                    aria-expanded={isExpanded}
                    aria-controls={`submenu-${item.id}`}
                  >
                    <Icon size={18} />
                    {!collapsed && (
                      <>
                        <span className="nav-label">{item.label}</span>
                        <ChevronDown
                          size={15}
                          className={`nav-chevron ${isExpanded ? 'rotated' : ''}`}
                        />
                      </>
                    )}
                  </button>

                  {!collapsed && (
                    <div
                      id={`submenu-${item.id}`}
                      className={`nav-submenu ${isExpanded ? 'open' : ''}`}
                    >
                      <div className="nav-submenu-inner">
                        {item.children.map((child) => {
                          const ChildIcon = child.icon;
                          const active = isItemActive(child, location.pathname, location.search, location.hash);
                          return (
                            <NavLink
                              key={child.to}
                              to={child.to}
                              onClick={onClose}
                              className={`nav-sublink ${active ? 'active' : ''}`}
                            >
                              <ChildIcon size={15} />
                              <span>{child.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            // Direct link
            const active = isItemActive(item, location.pathname, location.search, location.hash);

            return (
              <NavLink
                key={item.id}
                to={item.to}
                onClick={onClose}
                className={`nav-link ${active ? 'active' : ''}`}
                onMouseEnter={(e) => showTooltip(e, item.badge > 0 ? `${item.label} (${item.badge})` : item.label)}
                onMouseLeave={hideTooltip}
              >
                <Icon size={18} />
                {!collapsed && (
                  <>
                    <span className="nav-label">{item.label}</span>
                    {item.badge > 0 && (
                      <span className="nav-badge">{item.badge > 99 ? '99+' : item.badge}</span>
                    )}
                  </>
                )}
                {collapsed && item.badge > 0 && (
                  <span className="nav-badge-dot">{item.badge > 9 ? '9+' : item.badge}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <Link
            to="/profile"
            onClick={onClose}
            className="sidebar-user-chip"
            style={{ marginBottom: 0 }}
            onMouseEnter={(e) => showTooltip(e, `${user?.name || 'User'} · ${ROLE_LABELS[user?.role] || user?.role}`)}
            onMouseLeave={hideTooltip}
          >
            <div className="avatar-circle">{getInitials(user?.name)}</div>
            {!collapsed && (
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.name}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)' }}>
                  {ROLE_LABELS[user?.role] || user?.role}
                </div>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {collapsed && tooltip && (
        <div
          className="sidebar-tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          role="tooltip"
        >
          {tooltip.label}
        </div>
      )}
    </>
  );
}
