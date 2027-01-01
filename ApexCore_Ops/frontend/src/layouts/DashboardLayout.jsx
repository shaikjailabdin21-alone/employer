import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/common/Sidebar';
import Header from '../components/common/Header';
import Footer from '../components/common/Footer';

const COLLAPSE_STORAGE_KEY = 'apexcore_sidebar_collapsed';

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem(COLLAPSE_STORAGE_KEY);
      if (saved !== null) return saved === 'true';
      // Default to compact icon-only sidebar on tablet widths when no user preference is saved
      return typeof window !== 'undefined' && window.innerWidth > 960 && window.innerWidth <= 1120;
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />
      <div className="app-main">
        <Header onMenuToggle={() => setSidebarOpen((v) => !v)} />
        <main className="page-container fade-in">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}
