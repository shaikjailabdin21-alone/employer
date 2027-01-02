import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { userHasPermission } from '../utils/formatters';
import UnauthorizedAccessHandler from '../components/common/UnauthorizedAccessHandler';
import Loader from '../components/common/Loader';

export default function RoleBasedRoute({ allowedRoles = [], requiredPermissions = [] }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Verifying permissions..." />;
  if (!user) return <Navigate to="/login" replace />;

  const roleOk = allowedRoles.length === 0 || allowedRoles.includes(user.role);
  const permsOk =
    requiredPermissions.length === 0 ||
    requiredPermissions.every((perm) => userHasPermission(user, perm));

  if (!roleOk || !permsOk) {
    return <UnauthorizedAccessHandler />;
  }
  return <Outlet />;
}
