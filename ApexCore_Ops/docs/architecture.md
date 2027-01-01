# FULLNESS LABS – ApexCore Ops Architecture

> **"One Platform. Complete Control."**

ApexCore Ops is split into two decoupled applications backed by MongoDB, plus centralized documentation under `docs/`.

---

## 1. Repository Layout

```text
ApexCore_Ops/
├── frontend/                  React 18 + Vite 6 SPA (http://localhost:5173)
│   ├── public/                Static branding assets (logo.png, favicon.ico)
│   └── src/
│       ├── main.jsx           Entry point
│       ├── App.jsx            Context providers + Router wrapper
│       ├── config/
│       │   └── navigation.js  Role-based navigation config (Admin sectioned + HR/TL/Employee)
│       ├── context/
│       │   ├── AuthContext.jsx         In-memory session hydrated via GET /api/auth/me
│       │   └── NotificationContext.jsx Unread count, polling/refresh, and toast stack
│       ├── hooks/
│       │   └── useStepUpAction.js      Reusable Step-up modal state & execution hook
│       ├── layouts/
│       │   ├── AuthLayout.jsx          Split dark-navy login/registration layout
│       │   └── DashboardLayout.jsx     Persistent sidebar, tablet auto-collapse, mobile drawer, header, footer
│       ├── components/common/
│       │   ├── Header.jsx              Top bar, global search, role/security badge, notification bell
│       │   ├── Sidebar.jsx             NavLink-driven sidebar, sections, accordion submenu, collapsed tooltips
│       │   ├── Footer.jsx              Application footer
│       │   ├── DataTable.jsx           Reusable responsive table with empty states
│       │   ├── FilterToolbar.jsx       Unified search, select filters, count label, and action slot
│       │   ├── ModuleHub.jsx           URL-synced (?tab=), role-filtered tabbed hub shell
│       │   ├── Modal.jsx               Accessible dialog container
│       │   ├── ConfirmDialog.jsx       Reusable confirmation modal
│       │   ├── Loader.jsx              Loading spinner component
│       │   └── StepUpModal.jsx         Autofill-hardened Admin Step-up password verification modal
│       ├── pages/
│       │   ├── auth/          Login.jsx, Register.jsx, ChangePassword.jsx
│       │   ├── admin/         AdminLogin.jsx, AdminDashboard.jsx, EmployeeManagement.jsx,
│       │   │                  EmployeeRequests.jsx, Departments.jsx, Teams.jsx, Projects.jsx,
│       │   │                  Tests.jsx, Results.jsx, Policies.jsx, Requests.jsx, Feedback.jsx,
│       │   │                  SecuritySettings.jsx, AuditHistory.jsx, BackupRecovery.jsx,
│       │   │                  PeopleHub.jsx, OrganizationHub.jsx, AssessmentHub.jsx,
│       │   │                  SupportHub.jsx, SecurityAuditHub.jsx
│       │   ├── hr/            HRDashboard.jsx
│       │   ├── teamleader/    TeamLeaderDashboard.jsx
│       │   ├── employee/      EmployeeDashboard.jsx, MyProjects.jsx, MyResults.jsx,
│       │   │                  MyPolicies.jsx, MyRequests.jsx, MyFeedback.jsx
│       │   └── shared/        Profile.jsx (3 tabs: Personal, Certificates, Account Security),
│       │                      Notifications.jsx
│       ├── routes/
│       │   ├── AppRoutes.jsx           Exact Admin routes + hub routes + legacy redirects
│       │   ├── ProtectedRoute.jsx      Session & mandatory temp-password change guard
│       │   └── RoleBasedRoute.jsx      Role allowlist guard
│       ├── services/
│       │   ├── api.js                  Axios instance (credentials: true, refresh interceptor, withStepUp)
│       │   ├── authService.js
│       │   ├── employeeService.js
│       │   ├── teamService.js
│       │   ├── projectService.js
│       │   ├── certificateService.js
│       │   ├── notificationService.js
│       │   └── opsService.js           Tests, Results, Export CSV, Policies, Requests, Feedback, Security, Audit, Backups
│       ├── styles/            theme.css, global.css, components.css, dashboard.css, responsive.css
│       └── utils/             formatters.js
├── backend/                   Node.js (CommonJS) + Express 4 REST API (http://localhost:5000)
│   ├── server.js              dotenv load, MongoDB connection, backup scheduler, graceful shutdown
│   ├── app.js                 Helmet, CORS, rate limit, cookies, API index, 16 mounted route groups
│   ├── config/                database.js, email.js, environment.js
│   ├── models/                16 Mongoose schemas (see docs/database-design.md)
│   ├── controllers/           16 modular controllers matching each resource
│   ├── routes/                16 Express routers with validation & RBAC middleware
│   ├── middleware/            auth, role, stepUp, validation, rateLimit, upload, error
│   ├── services/              audit, backup, email, notification, password, stepUp, token
│   ├── utils/                 constants.js, generateToken.js, responseHandler.js
│   ├── scripts/               seed.js (bootstraps initial Owner/Admin account)
│   ├── tests/                 9 automated test suites + helpers.js
│   ├── uploads/               Non-public storage (projects/, certificates/)
│   └── backups/               Encrypted AES-256-GCM .enc archives
└── docs/                      This documentation suite
```

---

## 2. Frontend Architecture Notes

- **State & Auth**: `AuthContext` holds the authenticated user purely in React memory hydrated from `GET /api/auth/me`. Cookies (`HttpOnly`) carry tokens; `localStorage` stores only UI sidebar collapse state (`apexcore_sidebar_collapsed`).
- **Admin Sidebar & Responsive Shell**:
  - Desktop (`> 1120px`): Persistent expanded sidebar (`264px`).
  - Tablet (`961px–1120px`): Defaults to collapsed icon-only mode (`76px`) with floating fixed tooltips if no preference is saved.
  - Mobile (`<= 960px`): Slide-in drawer with backdrop overlay, toggle button, and auto-close on link selection.
  - `Assessment Management` is an expandable accordion parent auto-opening on `/admin/tests` and `/admin/results`.
- **Route Strategy**:
  - All primary Admin pages are mounted directly at their exact paths (`/admin/employees`, `/admin/employee-requests`, `/admin/departments`, `/admin/teams`, `/admin/projects`, `/admin/tests`, `/admin/results`, `/admin/policies`, `/admin/requests`, `/admin/feedback`, `/admin/security`, `/admin/audit`, `/admin/backups`) so `NavLink` active states work natively.
  - Consolidated tabbed hub routes (`/admin/people`, `/admin/organization`, `/admin/assessments`, `/admin/support`, `/admin/security-audit`) remain mounted and share reference-data fetching across tabs via `ModuleHub`.
  - `/account-security` redirects to `/profile?tab=security` (redundant `AccountSecurity.jsx` was removed).
- **Styling**: CSS custom properties (`theme.css`) power the dark-navy glassmorphism UI with neon cyan, blue, and violet accents.

---

## 3. Backend & Security Architecture

- **Authentication**: Dual JWT (`accessToken` + rotating `refreshToken`) via `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies, plus optional `Bearer` token header for API tests. No OTP, email verification, or forgot/reset password flows exist.
- **Session Invalidation**: Every `User` embeds a `sessionVersion` integer inside tokens. Password changes, logout-all, role updates, account disablement, and employee resignations increment `sessionVersion` to immediately revoke existing sessions.
- **Role-Based Access Control (RBAC)**: Backend middleware (`requireAuth`, `requireRoles`) and controller query scoping strictly enforce `admin` (plus `isOwner` for system reset), `hr` (read-only), `team_leader` (primary-team scoped, private fields stripped), and `employee` (own records only).
- **Admin Step-up Security**: Individual bcrypt-hashed `stepUpPasswordHash` separate from login password. Five failed attempts trigger a 5-minute lockout with remaining attempt reporting. Accepted via 5-minute `X-Step-Up-Token` or atomic `X-Step-Up-Password`.
- **Immutable Audit History**: `AuditLog` rejects updates/deletes via Mongoose pre-hooks (throwing `AUDIT_LOG_IMMUTABLE`), exposes only `GET /api/audit` endpoints, scrubs sensitive keys recursively, omits confidential feedback bodies, and links entries in a SHA-256 hash chain (`previousHash` → `entryHash`).
- **Protected File Storage**: Project documents (`backend/uploads/projects/`) and employee certificates (`backend/uploads/certificates/`) are stored outside public static serving and downloaded strictly through authorized controllers with path-traversal protection.
- **Encrypted Backups & Recovery**: `backupService` creates AES-256-GCM encrypted `.enc` archives with 12-byte IV, GCM authTag, and dual SHA-256 checksums. Restore validates integrity first, takes a `pre_restore` safety backup, enforces retention/minimum-keep controls, and strictly preserves `AuditLog`.
- **CSV Export Hardening**: `GET /api/results/export` neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r` prefixed with `'`) and logs an audit entry.
