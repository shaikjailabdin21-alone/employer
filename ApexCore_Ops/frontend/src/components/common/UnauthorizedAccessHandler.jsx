import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getHomeRouteForRole } from '../../utils/formatters';

/**
 * Safely intercepts unauthorized route navigation and redirects the user
 * to their own authorized role dashboard without flashing restricted content.
 */
export default function UnauthorizedAccessHandler() {
  const { user } = useAuth();
  const { addToast } = useNotifications();
  const navigate = useNavigate();

  useEffect(() => {
    const target = user?.homeRoute || getHomeRouteForRole(user?.role);
    addToast?.('You do not have permission to access that page. Redirecting to your workspace.', 'error');
    navigate(target, { replace: true });
  }, [user, navigate, addToast]);

  return (
    <div className="empty-state" style={{ minHeight: '40vh', justifyContent: 'center' }}>
      <ShieldAlert size={36} color="#ffffff" opacity={0.8} />
      <div style={{ fontWeight: 700, fontSize: '1rem' }}>Access Restricted</div>
      <div className="form-hint">Redirecting you to your authorized dashboard...</div>
    </div>
  );
}
