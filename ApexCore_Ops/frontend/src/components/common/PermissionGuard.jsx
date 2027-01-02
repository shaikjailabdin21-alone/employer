import { useAuth } from '../../context/AuthContext';
import { userHasPermission } from '../../utils/formatters';

/**
 * Conditionally renders UI actions/sections only when the backend-verified
 * authenticated user holds the required role/permissions.
 */
export default function PermissionGuard({ permission, roles = [], fallback = null, children }) {
  const { user } = useAuth();
  if (!user) return fallback;
  if (roles.length > 0 && !roles.includes(user.role)) return fallback;
  if (permission && !userHasPermission(user, permission)) return fallback;
  return children;
}
