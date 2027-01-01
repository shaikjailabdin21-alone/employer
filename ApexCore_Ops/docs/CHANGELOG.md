# Changelog & Latest Platform Status

**Repository:** `https://github.com/shaikjailabdin21-alone/employer.git` (branch: `master`)
**Last Updated:** 2027-01-01
**Baseline Code Commit:** `ab313bc`

---

## Summary of Latest Updates

### 0. Complete SMTP & Nodemailer Removal
- Removed `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` from `backend/.env`, `backend/.env.example`, and `config/environment.js`.
- Deleted unused `backend/config/email.js` and `backend/services/emailService.js`, removed `nodemailer` from `backend/package.json`, and dropped unused email calls from `employeeController.js` and `securityController.js` (in-app notifications remain active).
- Removed the unused SMTP status row/warning banner from `SecuritySettings.jsx` and updated `SecurityAuditHub.jsx` and docs.

### 1. Portal Audit & Reliability Fixes (Frontend)
Audited all Auth, Admin, Employee, Shared routes, contexts, services, and responsive styles:
- **`AdminLogin.jsx`**: Added `mustChangePassword` redirect guard on both auto-redirect and post-login submit so Admin accounts with temporary passwords route directly to `/change-password`.
- **`Register.jsx`**: Added password & confirm-password visibility toggles (`Eye` / `EyeOff`), client-side `name.trim().length >= 2` validation, and trimmed `name` / `email` submission.
- **`Notifications.jsx`**: Added inline error banner + **Retry** action (no longer shows `"You're all caught up"` on load failure), **Refresh** button, per-item `markingId` / `markingAll` disabled guards, and safe leading-`/` route validation before `navigate(item.link)`.
- **`Profile.jsx`**: Wrapped certificate download in `try/catch` with toast errors, replaced silent `.catch(() => [])` with explicit `certError` alert, added `loadError` + **Retry** screen, `deletingCertId` busy state, and `loggingOutAll` disabled state.
- **`EmployeeDashboard.jsx`**: Added **Retry** button in error alert and added `My Profile` shortcut tile to balance the 6-tile workspace shortcuts grid.
- **`MyProjects.jsx`**: Wrapped document download in `try/catch`, added `loadError` + **Retry** screen (replacing misleading empty state on error), and added `FilterToolbar` search + status filter.
- **`MyRequests.jsx`**: Added `loadError` + **Retry** state, `submitting` double-submit guard, client-side `minLength`/`maxLength` validation matching backend validators, and **View Details** modal displaying full description and Admin response.
- **`MyPolicies.jsx`**: Added `loadError` + **Retry** state, null-safe content slice fallback, and `FilterToolbar` search + acknowledgement status filter.
- **`MyFeedback.jsx`**: Added `loadError` + **Retry** state, `submitting` double-submit guard with minimum-length hint, and **View Details** modal to re-read confidential submissions and Admin responses.
- **`admin/Projects.jsx`**: Wrapped `removeMember()` and `downloadDocument()` in `try/catch` with error toasts.
- **`components/common/Modal.jsx`**: Added `Escape` key handler to close open modals.
- **`styles/responsive.css`**: Stacked `.toolbar`, `.toolbar-group`, `.search-box`, and filter `<select>` controls at `100%` width on mobile (`<= 680px`) to prevent horizontal overflow.

### 2. Earlier Major Milestones Included in `ab313bc`
- **Admin Sidebar Reorganization**: Sectioned navigation (`MAIN MENU`, expandable `ASSESSMENT MANAGEMENT` with `Weekly Exams` `/admin/tests` and `Marks & Results` `/admin/results`, `COMPANY MANAGEMENT`, `SYSTEM MANAGEMENT`, `ACCOUNT`) using `NavLink`, desktop persistence, tablet auto-collapse (`961px–1120px`) with tooltips, and mobile slide-in drawer (`<= 960px`). Employee, HR, and Team Leader sidebars preserved.
- **Admin Dashboard Live Telemetry**: Real MongoDB KPIs (`Total Employees`, `Active Projects`, `Pending Requests`, `Upcoming Exams`), role-wise completed projects table, workforce bar chart, project status overview pie chart + legend, upcoming exams list, pending administrative actions panel, and employee certificates table.
- **Marks & Results + Interest & Schedule Tracking**: Subject-wise percentage/total/overall %/grade/pass-fail auto-calculation, optional `Employee.academyStartupInterest` (`null` vs `0%`) and `Employee.visitJoiningSchedule`, `GET /api/results/employee/:employeeId/profile`, `PATCH /api/results/employee/:employeeId/assessment-profile` (Admin only, audited), formula-safe `GET /api/results/export` CSV download (`admin` & `hr`), strict per-role field projections, and Employee `MyResults.jsx` detail view.
- **Shared Frontend Infrastructure**: Added `ModuleHub.jsx`, `FilterToolbar.jsx`, `useStepUpAction.js`, and 5 tabbed hub routes (`/admin/people`, `/admin/organization`, `/admin/assessments`, `/admin/support`, `/admin/security-audit`); converted `Profile.jsx` to 3 URL-synced tabs (`Personal Information`, `Certificates`, `Account Security`) and removed redundant `AccountSecurity.jsx`.
- **Self-Service Projects & Certificates**: Employee `Add Project` (`POST /api/projects/my`) and protected certificate uploads/downloads (`/api/certificates`).
- **Authentication Simplification**: Direct self-registration with Job Role (`Designer`, `Developer`, `CO`, `COO`) and auto-login; OTP, email verification, and forgot/reset password completely removed; 1–128 character password policy configured; dedicated Admin Portal at `/admin`.

---

## Verified Automated & Build Status

### 1. Backend Automated Tests (`15/15` passed across `9` suites)
Executed against isolated `mongodb-memory-server`:
- `auth.test.js` (`3/3`)
- `backups.test.js` (`1/1`)
- `employees.test.js` (`1/1`)
- `notifications.test.js` (`1/1`)
- `projects.test.js` (`2/2`)
- `registration.test.js` (`2/2`)
- `results.test.js` (`1/1`)
- `roles.test.js` (`1/1`)
- `security.test.js` (`3/3`)

### 2. Static Audits & Frontend Build (passed)
- Relative import audit: `323` checked, `0` broken.
- Route / link audit (`to` & `navigate()`): `53` checked, `0` bad.
- Vite production build: `2123` modules transformed, `0` errors (`11.75s`). *(Standard Rollup notice for chunk > 500 kB.)*
- Pre-push secret scan on `ab313bc`: `0` `.env`, `node_modules/`, `dist/`, uploads, backups, URIs, or credentials tracked.

### 3. Manual Browser Verification (Pending)
- Interactive click-through in a live Chrome browser across desktop, tablet, and mobile viewports (plus live MongoDB Atlas smoke test) should be performed on the running dev servers after deployment or local startup.
