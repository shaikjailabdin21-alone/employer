import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Reusable consolidated module shell with URL-synced, role-filtered tabs.
 * Falls back safely to the first permitted tab when ?tab= is missing or unauthorized.
 */
export default function ModuleHub({
  title,
  description,
  headerAction = null,
  tabs = [],
  defaultTab,
  onTabChange,
  children,
}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const allowedIds = useMemo(() => tabs.map((t) => t.id), [tabs]);
  const fallbackTab = useMemo(() => {
    if (defaultTab && allowedIds.includes(defaultTab)) return defaultTab;
    return allowedIds[0] || '';
  }, [defaultTab, allowedIds]);

  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab && allowedIds.includes(requestedTab) ? requestedTab : fallbackTab;

  // Normalize missing or unauthorized ?tab= values in the URL cleanly.
  useEffect(() => {
    const isUnauthorized = requestedTab && !allowedIds.includes(requestedTab);
    if (fallbackTab && (isUnauthorized || (!requestedTab && tabs.length > 1))) {
      const next = new URLSearchParams(searchParams);
      next.set('tab', fallbackTab);
      setSearchParams(next, { replace: true });
    }
  }, [requestedTab, allowedIds, fallbackTab, tabs.length, searchParams, setSearchParams]);

  const handleSelectTab = (tabId) => {
    if (tabId === activeTab || !allowedIds.includes(tabId)) return;
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    // Clear ephemeral table search query when switching between unrelated hub tabs.
    if (next.has('search')) next.delete('search');
    setSearchParams(next);
    onTabChange?.(tabId);
  };

  const activeMeta = tabs.find((t) => t.id === activeTab);

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-description">{activeMeta?.description || description}</p>
        </div>
        {headerAction}
      </div>

      {tabs.length > 1 && (
        <div style={{ marginBottom: 18 }}>
          <div className="tabs" role="tablist" aria-label={`${title} sections`}>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  id={`hub-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`hub-panel-${tab.id}`}
                  className={`tab-btn ${isActive ? 'active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}
                  onClick={() => handleSelectTab(tab.id)}
                >
                  {Icon && <Icon size={15} />}
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="badge badge-info" style={{ padding: '1px 7px', fontSize: '0.68rem' }}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div id={`hub-panel-${activeTab}`} role="tabpanel" aria-labelledby={`hub-tab-${activeTab}`}>
        {typeof children === 'function' ? children(activeTab) : children}
      </div>
    </div>
  );
}
