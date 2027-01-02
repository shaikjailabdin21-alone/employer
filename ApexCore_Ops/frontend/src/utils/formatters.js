export const ROLE_LABELS = {
  ceo: 'CEO',
  coo: 'COO',
  admin: 'Administrator',
  designer: 'Designer',
  developer: 'Developer',
  employee: 'Employee',
  support_staff: 'Labor / Support Staff',
  hr: 'HR (Read-Only)',
  team_leader: 'Team Leader',
};

export const ALL_ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function getHomeRouteForRole(role) {
  switch (role) {
    case 'ceo':
      return '/ceo/dashboard';
    case 'coo':
      return '/coo/dashboard';
    case 'admin':
      return '/admin/dashboard';
    case 'designer':
      return '/designer/dashboard';
    case 'developer':
      return '/developer/dashboard';
    case 'support_staff':
      return '/support/dashboard';
    case 'hr':
      return '/hr/dashboard';
    case 'team_leader':
      return '/team-leader/dashboard';
    default:
      return '/employee/dashboard';
  }
}

export function userHasPermission(user, permission) {
  if (!user || !permission) return false;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatBytes(bytes = 0) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function getStatusBadgeClass(status = '') {
  const s = String(status).toLowerCase();
  if (['active', 'approved', 'completed', 'published', 'verified', 'resolved', 'success', 'addressed', 'graded', 'restored', 'present'].includes(s)) {
    return 'badge badge-success';
  }
  if (['pending', 'in_review', 'planning', 'on_hold', 'on_leave', 'draft', 'submitted', 'selected', 'reviewed', 'todo', 'in_progress', 'late', 'half_day'].includes(s)) {
    return 'badge badge-warning';
  }
  if (['resigned', 'terminated', 'rejected', 'disabled', 'corrupted', 'failed', 'denied', 'failure', 'critical', 'urgent', 'absent', 'blocked'].includes(s)) {
    return 'badge badge-danger';
  }
  if (['owner', 'admin', 'ceo', 'coo', 'lead'].includes(s)) {
    return 'badge badge-purple';
  }
  return 'badge badge-info';
}

export function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'FN';
}
