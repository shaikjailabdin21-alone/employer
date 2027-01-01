const ROLES = Object.freeze({
  ADMIN: 'admin',
  HR: 'hr',
  TEAM_LEADER: 'team_leader',
  EMPLOYEE: 'employee',
});

const ALL_ROLES = Object.values(ROLES);

const REGISTRATION_JOB_ROLES = Object.freeze(['Designer', 'Developer', 'CO', 'COO']);

const APPROVAL_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

const ACCOUNT_STATUSES = Object.freeze({
  PENDING: 'pending',
  ACTIVE: 'active',
  DISABLED: 'disabled',
  REJECTED: 'rejected',
});

const EMPLOYMENT_STATUSES = Object.freeze({
  ACTIVE: 'active',
  ON_LEAVE: 'on_leave',
  RESIGNED: 'resigned',
  TERMINATED: 'terminated',
});

const INACTIVE_EMPLOYMENT_STATUSES = Object.freeze([
  EMPLOYMENT_STATUSES.RESIGNED,
  EMPLOYMENT_STATUSES.TERMINATED,
]);

const PROJECT_STATUSES = Object.freeze(['planning', 'active', 'on_hold', 'completed', 'archived']);
const PROJECT_PRIORITIES = Object.freeze(['low', 'medium', 'high', 'critical']);
const MEMBERSHIP_STATUSES = Object.freeze(['active', 'removed', 'former']);
const TEST_STATUSES = Object.freeze(['draft', 'published', 'completed', 'archived']);
const RESULT_STATUSES = Object.freeze(['selected', 'pending', 'graded', 'published']);
const POLICY_STATUSES = Object.freeze(['draft', 'published', 'archived']);
const POLICY_CATEGORIES = Object.freeze(['hr', 'security', 'conduct', 'operations', 'compliance', 'general']);
const REQUEST_STATUSES = Object.freeze(['pending', 'in_review', 'approved', 'rejected', 'resolved']);
const REQUEST_CATEGORIES = Object.freeze(['leave', 'equipment', 'access', 'document', 'schedule', 'other']);
const REQUEST_PRIORITIES = Object.freeze(['low', 'medium', 'high', 'urgent']);
const FEEDBACK_STATUSES = Object.freeze(['submitted', 'reviewed', 'addressed']);
const FEEDBACK_CATEGORIES = Object.freeze(['workplace', 'management', 'process', 'safety', 'ethics', 'suggestion', 'other']);

const NOTIFICATION_CATEGORIES = Object.freeze([
  'registration',
  'project',
  'team',
  'test',
  'result',
  'policy',
  'request',
  'feedback',
  'security',
  'system',
  'backup',
]);

const SENSITIVE_FIELDS = Object.freeze([
  'password',
  'passwordHash',
  'newPassword',
  'currentPassword',
  'confirmPassword',
  'temporaryPassword',
  'stepUpPassword',
  'stepUpPasswordHash',
  'stepUpToken',
  'refreshToken',
  'refreshTokenHash',
  'accessToken',
  'token',
  'secret',
  'encryptionKey',
]);

const STEP_UP_MAX_ATTEMPTS = 5;
const STEP_UP_LOCKOUT_MS = 5 * 60 * 1000;
const STEP_UP_TOKEN_TTL = '5m';
const LOGIN_MAX_ATTEMPTS = 8;
const LOGIN_LOCKOUT_MS = 10 * 60 * 1000;
const TEMP_PASSWORD_LENGTH = 14;

// Any non-empty password up to 128 characters (no character-class restrictions)
const PASSWORD_POLICY_REGEX = /^[\s\S]{1,128}$/;

module.exports = {
  ROLES,
  ALL_ROLES,
  REGISTRATION_JOB_ROLES,
  APPROVAL_STATUSES,
  ACCOUNT_STATUSES,
  EMPLOYMENT_STATUSES,
  INACTIVE_EMPLOYMENT_STATUSES,
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  MEMBERSHIP_STATUSES,
  TEST_STATUSES,
  RESULT_STATUSES,
  POLICY_STATUSES,
  POLICY_CATEGORIES,
  REQUEST_STATUSES,
  REQUEST_CATEGORIES,
  REQUEST_PRIORITIES,
  FEEDBACK_STATUSES,
  FEEDBACK_CATEGORIES,
  NOTIFICATION_CATEGORIES,
  SENSITIVE_FIELDS,
  STEP_UP_MAX_ATTEMPTS,
  STEP_UP_LOCKOUT_MS,
  STEP_UP_TOKEN_TTL,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_LOCKOUT_MS,
  TEMP_PASSWORD_LENGTH,
  PASSWORD_POLICY_REGEX,
};
