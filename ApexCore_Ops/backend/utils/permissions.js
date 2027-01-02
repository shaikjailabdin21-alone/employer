const { ROLES, ALL_ROLES } = require('./constants');

const ROLE_LABELS = Object.freeze({
  [ROLES.CEO]: 'CEO',
  [ROLES.COO]: 'COO',
  [ROLES.ADMIN]: 'Administrator',
  [ROLES.DESIGNER]: 'Designer',
  [ROLES.DEVELOPER]: 'Developer',
  [ROLES.EMPLOYEE]: 'Employee',
  [ROLES.SUPPORT_STAFF]: 'Labor / Support Staff',
  [ROLES.HR]: 'HR (Read-Only)',
  [ROLES.TEAM_LEADER]: 'Team Leader',
});

const ROLE_HOME_ROUTES = Object.freeze({
  [ROLES.CEO]: '/ceo/dashboard',
  [ROLES.COO]: '/coo/dashboard',
  [ROLES.ADMIN]: '/admin/dashboard',
  [ROLES.DESIGNER]: '/designer/dashboard',
  [ROLES.DEVELOPER]: '/developer/dashboard',
  [ROLES.EMPLOYEE]: '/employee/dashboard',
  [ROLES.SUPPORT_STAFF]: '/support/dashboard',
  [ROLES.HR]: '/hr/dashboard',
  [ROLES.TEAM_LEADER]: '/team-leader/dashboard',
});

const SELF_BASE_PERMISSIONS = Object.freeze([
  'profile:self',
  'notifications:self',
  'attendance:self',
  'tasks:self',
  'projects:self',
  'policies:read',
  'requests:self',
  'feedback:self',
  'certificates:self',
]);

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.CEO]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:ceo',
    'employees:read',
    'departments:read',
    'teams:read',
    'projects:read_all',
    'tasks:read_all',
    'attendance:read_all',
    'tests:read',
    'results:read_all',
    'certificates:read_all',
    'leadership:read',
    'reports:executive',
  ]),
  [ROLES.COO]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:coo',
    'employees:read',
    'departments:read',
    'teams:read',
    'projects:read_all',
    'tasks:read_all',
    'tasks:manage',
    'attendance:read_all',
    'attendance:manage',
    'tests:read',
    'results:read_all',
    'certificates:read_all',
    'leadership:read',
    'reports:operations',
  ]),
  [ROLES.ADMIN]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:admin',
    'users:read',
    'users:manage',
    'employees:read',
    'employees:manage',
    'departments:read',
    'departments:manage',
    'teams:read',
    'teams:manage',
    'projects:read_all',
    'projects:manage',
    'tasks:read_all',
    'tasks:manage',
    'attendance:read_all',
    'attendance:manage',
    'tests:read',
    'tests:manage',
    'results:read_all',
    'results:manage',
    'certificates:read_all',
    'policies:manage',
    'requests:read_all',
    'feedback:read_all',
    'leadership:read',
    'reports:executive',
    'reports:operations',
    'reports:admin',
    'security:manage',
    'audit:read',
    'backups:manage',
  ]),
  [ROLES.DESIGNER]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:designer',
    'tasks:design_submit',
    'results:self',
  ]),
  [ROLES.DEVELOPER]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:developer',
    'tasks:dev_track',
    'results:self',
  ]),
  [ROLES.EMPLOYEE]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:employee',
    'tests:read',
    'results:self',
  ]),
  [ROLES.SUPPORT_STAFF]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:support',
    'tasks:duty_update',
  ]),
  [ROLES.HR]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:hr',
    'employees:read',
    'departments:read',
    'teams:read',
    'projects:read_all',
    'attendance:read_all',
    'tests:read',
    'results:read_all',
    'certificates:read_all',
  ]),
  [ROLES.TEAM_LEADER]: Object.freeze([
    ...SELF_BASE_PERMISSIONS,
    'dashboard:team_leader',
    'employees:read_team',
    'departments:read',
    'teams:read_team',
    'tests:read',
    'results:read_team',
  ]),
});

const COMPANY_WIDE_READ_ROLES = Object.freeze([ROLES.ADMIN, ROLES.CEO, ROLES.COO, ROLES.HR]);
const SELF_ONLY_ROLES = Object.freeze([ROLES.EMPLOYEE, ROLES.DESIGNER, ROLES.DEVELOPER, ROLES.SUPPORT_STAFF]);

function isValidRole(role) {
  return ALL_ROLES.includes(role);
}

function getPermissionsForRole(role) {
  return ROLE_PERMISSIONS[role] || [];
}

function hasPermission(role, permission) {
  return getPermissionsForRole(role).includes(permission);
}

function getHomeRouteForRole(role) {
  return ROLE_HOME_ROUTES[role] || '/employee/dashboard';
}

function getRoleLabel(role) {
  return ROLE_LABELS[role] || 'Employee';
}

function isCompanyWideReader(role) {
  return COMPANY_WIDE_READ_ROLES.includes(role);
}

function isSelfOnlyRole(role) {
  return SELF_ONLY_ROLES.includes(role);
}

/**
 * Safely maps an existing employee designation to a system role.
 * Ambiguous or unknown designations ALWAYS fall back to 'employee' (never escalates privilege).
 */
function mapDesignationToRole(designation = '') {
  const d = String(designation || '').trim().toLowerCase();
  if (!d) return ROLES.EMPLOYEE;
  if (d === 'ceo' || d === 'chief executive officer') return ROLES.CEO;
  if (d === 'coo' || d === 'chief operating officer') return ROLES.COO;
  if (['designer', 'ui/ux designer', 'ui designer', 'ux designer', 'product designer', 'graphic designer', 'visual designer'].includes(d)) {
    return ROLES.DESIGNER;
  }
  if (['developer', 'software developer', 'software engineer', 'frontend developer', 'backend developer', 'full stack developer', 'fullstack developer', 'web developer', 'mobile developer'].includes(d)) {
    return ROLES.DEVELOPER;
  }
  if (['labor', 'labour', 'support staff', 'labor / support staff', 'maintenance', 'housekeeping', 'driver', 'security guard', 'office boy', 'helper', 'facility staff'].includes(d)) {
    return ROLES.SUPPORT_STAFF;
  }
  if (d === 'hr' || d === 'human resources' || d === 'hr manager' || d === 'hr executive') return ROLES.HR;
  if (d === 'team leader' || d === 'team lead') return ROLES.TEAM_LEADER;
  return ROLES.EMPLOYEE;
}

function serializeAuthUser(user) {
  const json = typeof user?.toJSON === 'function' ? user.toJSON() : { ...user };
  const role = isValidRole(json.role) ? json.role : ROLES.EMPLOYEE;
  return {
    ...json,
    role,
    roleLabel: getRoleLabel(role),
    homeRoute: getHomeRouteForRole(role),
    permissions: getPermissionsForRole(role),
  };
}

module.exports = {
  ROLE_LABELS,
  ROLE_HOME_ROUTES,
  ROLE_PERMISSIONS,
  COMPANY_WIDE_READ_ROLES,
  SELF_ONLY_ROLES,
  isValidRole,
  getPermissionsForRole,
  hasPermission,
  getHomeRouteForRole,
  getRoleLabel,
  isCompanyWideReader,
  isSelfOnlyRole,
  mapDesignationToRole,
  serializeAuthUser,
};
