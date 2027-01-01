# FULLNESS LABS – ApexCore Ops
## Complete Platform Documentation (Frontend, Backend, Employee & Admin Guide)

> **"One Platform. Complete Control."**

---

## 1. Platform Overview

**FULLNESS LABS – ApexCore Ops** is a full-stack company operations management platform built with the **MERN** stack (**React 18 + Vite 6**, **Node.js + Express.js**, **MongoDB + Mongoose**).

It centralizes employee onboarding, role-based dashboards, projects, certificates, weekly exams, subject-wise marks & results, Academy & Startup interest tracking, visit/joining schedules, company policies, employee requests, confidential feedback, notifications, account security, Admin Step-up Security, immutable Audit History, and AES-256-GCM encrypted backups.

| Layer | Technology | Local URL |
|---|---|---|
| **Frontend** | React 18, Vite 6, React Router, Axios, Recharts, Lucide React, CSS3 | `http://localhost:5173` |
| **Backend API** | Node.js (CommonJS), Express 4, Mongoose 8, JWT (HttpOnly cookies + Bearer), bcrypt, Multer, node-cron | `http://localhost:5000` |
| **Database** | MongoDB Atlas / Local MongoDB (`apexcore_ops`) | Configured via `MONGODB_URI` in `backend/.env` |

### Related Docs
- [Changelog & Latest Verification Status (`docs/CHANGELOG.md`)](CHANGELOG.md)
- [Architecture (`docs/architecture.md`)](architecture.md)
- [REST API Documentation (`docs/api-documentation.md`)](api-documentation.md)
- [Database Design (`docs/database-design.md`)](database-design.md)
- [Deployment & Verification Guide (`docs/deployment-guide.md`)](deployment-guide.md)

### Source Repository
- **GitHub**: `https://github.com/shaikjailabdin21-alone/employer.git` (branch: `master`)

### Key Portal URLs
- **Standard Sign In**: `http://localhost:5173/login`
- **Self-Registration**: `http://localhost:5173/register`
- **Dedicated Admin Portal Sign In**: `http://localhost:5173/admin`
- **API Status / Index**: `http://localhost:5000/api/`
- **API Health Check**: `http://localhost:5000/api/health`

---

## 2. User Roles & Access Control (RBAC)

All permissions are strictly enforced on **backend APIs** — frontend visibility is never a security boundary.

| Role | Access Scope |
|---|---|
| **Admin** (`admin`, optional `isOwner`) | Full company management, employee/dept/team/project/exam/result/interest/schedule/policy/request/feedback management, CSV export, Security Settings, Audit History, Backup & Recovery. Scoped system reset restricted to `isOwner: true`. |
| **HR** (`hr`) | Company-wide authorized **read-only** visibility across employees, departments, teams, projects, exams, marks & results (including CSV export), and certificates, plus personal self-service features. |
| **Team Leader** (`team_leader`) | Assigned primary-team members, team projects, and authorized published team results (private phone/address/emergency contact/notes/interest/schedule fields are stripped by backend). |
| **Employee** (`employee`) | Self-service workspace: own profile, certificates, projects (assigned + self-added), exam subject selection & personal results (with own recorded interest/schedule, excluding internal Admin notes), policies, requests, confidential feedback, notifications, and account security. |

> **Security Note**: Self-registration captures **Job Role / Designation** (`Designer`, `Developer`, `CO`, `COO`) inside `Employee.designation`. Backend `User.role` always defaults to `employee`.

---

## 3. Authentication & Admin Access

- **No OTP, No Email Verification, No Forgot/Reset Password**: Removed completely from frontend, backend, models, and env configuration.
- **Opening Behavior**: Unauthenticated `/` → `/login`; authenticated `/` → role dashboard; logout → clears cookies and redirects to `/login`.
- **Password Policy**: Accepts any non-empty password (**1–128 characters**), hashed using `bcrypt` (`BCRYPT_SALT_ROUNDS`, default `12`).
- **Dual JWT + `sessionVersion`**: HttpOnly cookies + Bearer support; password change, logout-all, role change, disablement, or resignation immediately invalidates prior tokens.
- **Admin Account**: `fullnesslabs@gmail.com` (`role: admin`, `isOwner: true`, Employee ID `FL-0004`, Dept `EXEC`) — sign in at `/admin`. *(Password is stored strictly as a bcrypt hash in MongoDB Atlas and never written to source code or docs.)*

---

## 4. Employee Guide

- **Register & Auto Sign-In (`/register`)**: Full Name, Email, Job Role (`Designer`/`Developer`/`CO`/`COO`), Password, Confirm Password → auto-assigns unique `FL-xxxx` Employee ID and opens `/employee/dashboard`.
- **Sidebar** (unchanged): `My Dashboard`, `My Projects`, `Tests & Results`, `Company Policies`, `My Requests`, `Confidential Feedback`, `Notifications`, `My Profile`, `Logout`.
- **My Projects (`/employee/projects`)**: Search/status filters (`FilterToolbar`), view assigned projects with safe download error handling, and click **Add Project** (`POST /api/projects/my`) with Name, Role, Purpose, Technologies, Status, Description, GitHub URL, and Project URL.
- **Weekly Exams & My Results (`/employee/results`)**: Select subjects/topics (including custom `Other` subject), view **Subject-wise Marks** modal (Max, Obtained, %, Outcome, Remarks, Totals, Grade, Pass/Fail), plus read-only cards for your own recorded **Academy & Startup Interest** and **Visit / Joining Schedule**.
- **Company Policies (`/employee/policies`)**: Search and acknowledgement-status filter, inline error/retry handling, and versioned acknowledgement confirmation.
- **My Requests (`/employee/requests`)** & **Confidential Feedback (`/employee/feedback`)**: Double-submit guards, error/retry states, client-side validation matching backend limits, and **View Details** modals to review full submitted text and Admin responses.
- **Notifications (`/notifications`)**: Refresh button, error/retry handling, per-item marking guards, unread filters, and safe route navigation.
- **My Profile (`/profile`)**: Unified 3-tab page with error/retry handling and safe certificate download/delete guards:
  1. `Personal Information` (`?tab=personal`)
  2. `Certificates` (`?tab=certificates`, add/edit/download/delete using 4 fields: **Certificate Name***, **Issued By***, optional **Certificate Document** PDF/PNG/JPG/WEBP/DOC/DOCX max 10 MB, optional **Description**)
  3. `Account Security` (`?tab=security`, password change & sign-out all devices)
  *(Legacy `/account-security` redirects to `/profile?tab=security`; hash bookmarks `#personal-profile`, `#certificates`, `#account-security` are translated automatically.)*

---

## 5. Admin Guide

### 5.1 Admin Sidebar Navigation
- **MAIN MENU**: `Dashboard` (`/admin/dashboard`), `Employees` (`/admin/employees`), `Registration Queue` (`/admin/employee-requests`), `Departments` (`/admin/departments`), `Teams` (`/admin/teams`), `Projects` (`/admin/projects`)
- **ASSESSMENT MANAGEMENT** *(expandable accordion, auto-expands on `/admin/tests` & `/admin/results`)*: `Weekly Exams` (`/admin/tests`), `Marks & Results` (`/admin/results`)
- **COMPANY MANAGEMENT**: `Company Policies` (`/admin/policies`), `Employee Requests` (`/admin/requests`), `Confidential Feedback` (`/admin/feedback`), `Notifications` (`/notifications`, live unread badge)
- **SYSTEM MANAGEMENT**: `Security Settings` (`/admin/security`), `Audit History` (`/admin/audit`), `Backup & Recovery` (`/admin/backups`)
- **ACCOUNT**: `My Profile` (`/profile`), `Sign Out`
- *Responsive*: Persistent on desktop (`> 1120px`), defaults to collapsed icon-only with floating tooltips on tablet (`961px–1120px`), slide-in drawer with overlay on mobile (`<= 960px`).

### 5.2 Admin Dashboard (`/admin/dashboard`)
Live MongoDB telemetry (zero hardcoded statistics):
- **KPIs**: `Total Employees`, `Active Projects`, `Pending Requests`, `Upcoming Exams`
- **Employee Statistics**: Role-wise members & completed projects table + `Workforce by Role` bar chart
- **Project Status Overview**: Pie chart + per-status badge legend
- **Upcoming Weekly Exams** list & **Pending Administrative Actions** (live counts linking to Registration Queue, Employee Requests, Confidential Feedback, and Step-up Security)
- **Employee Certificates** table (Employee, Certificate Name, Issued By, Description, protected Document download)
- **Recent Activity & Audit Trail**, **Security Posture**, and **Quick Actions**

### 5.3 Assessment Management → Marks & Results (`/admin/results`)
- Live KPI strip: `Results Shown`, `Average Score`, `Pass Rate`, `Interest Recorded`.
- Search by name/ID/email/exam + filters by **Subject**, **Department**, **Team**, **Publication Status**, and **Result Outcome** (`Pass`/`Fail`/`No Marks`).
- **View Details** modal (4 tabs):
  1. `Subject Marks & History` (Subject, Max Marks, Obtained Marks, Subject %, Pass/Fail, Remarks, Total, Overall %, Grade, Status + historical exams)
  2. `Complete Profile` (Full Name, Employee ID, Email, Phone, Role/Designation, Dept, Team, Joining Date, Status, Account details, Address, Skills, Emergency Contact, Admin notes)
  3. `Academy & Startup` (Academy %, Startup %, Interest Level, Career Preferences, Areas of Interest, Notes — explicitly displays `Not recorded` when `null`)
  4. `Visit & Joining` (Expected Visit Date/Time, Actual Arrival Date/Time, Status, Notes)
- **Enter / Update Marks** modal with pre-filled existing scores and live auto-calculation.
- **Interest / Schedule** modal reusing existing `Employee` records (no duplicates).
- **Export CSV** (`admin`/`hr`, formula-safe) and **Print**.

### 5.4 Other Core Admin Modules
- **Employees (`/admin/employees`)**: `Current` / `Former History` / `All Records`, single-display 14-char temp password creation, resignation auto-disable + session invalidation + history preservation (`Step-up`).
- **Registration Queue (`/admin/employee-requests`)**: Approve/reject manually pending accounts (`Step-up`).
- **Departments (`/admin/departments`)** & **Teams (`/admin/teams`)**: Search/status filters, single active primary team enforcement, historical leader/member logs (`Step-up`).
- **Projects (`/admin/projects`)**: Search/status filters, ownership/team roster, self-added metadata display, protected document upload/download/delete (`Step-up` on delete).
- **Policies (`/admin/policies`)**: Versioned publishing with acknowledgement reset (`Step-up`).
- **Requests (`/admin/requests`)** & **Confidential Feedback (`/admin/feedback`)**: Search/status filters, restricted confidential feedback visibility.
- **Security Settings (`/admin/security`)**: Individual Step-up password (5 attempts → 5-min lockout), audit integrity status, Owner-only scoped system reset.
- **Audit History (`/admin/audit`)**: Read-only SHA-256 hash-chained log + `Verify Hash Chain`.
- **Backup & Recovery (`/admin/backups`)**: AES-256-GCM `.enc` backups, tamper detection, retention protection, safe restore (`pre_restore` snapshot + Audit History preservation), minimum-keep delete (`Step-up`).

---

## 6. Architecture Summary & Hub Routes
- Consolidated tabbed hubs remain available alongside the exact routes above: `/admin/people`, `/admin/organization`, `/admin/assessments`, `/admin/support`, `/admin/security-audit`.
- Shared reusable frontend modules: `ModuleHub.jsx`, `FilterToolbar.jsx`, `useStepUpAction.js`, `Sidebar.jsx`, `DataTable.jsx`, `Modal.jsx`, `StepUpModal.jsx`.
- Backend comprises **16 Mongoose models**, **16 controllers**, **16 Express routers**, **7 middleware modules**, **6 services**, and **10 automated test suites** (`npm test`).

---

## 7. Quick Startup Commands
```bash
# Backend (http://localhost:5000)
cd ApexCore_Ops/backend && npm install && npm run dev

# Frontend (http://localhost:5173)
cd ApexCore_Ops/frontend && npm install && npm run dev

# Tests & Build
cd ApexCore_Ops/backend && npm test
cd ApexCore_Ops/frontend && npm run build
```
