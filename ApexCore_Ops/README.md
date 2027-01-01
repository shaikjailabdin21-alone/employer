# FULLNESS LABS – ApexCore Ops

> **"One Platform. Complete Control."**

A full-stack company operations management platform built with **React 18 + Vite 6**, **Node.js + Express.js**, and **MongoDB (Mongoose)**.

## Key Features
- **Four Role-Specific Workspaces**: Admin, HR (authorized read-only), Team Leader (team-scoped read-only), and Employee (self-service).
- **Direct Authentication & Onboarding**: Self-registration (`/register`) captures Full Name, Email, Job Role (`Designer`, `Developer`, `CO`, `COO`), Password, and Confirm Password — no OTP, no email verification, no forgot/reset password. Auto-assigns a unique `FL-xxxx` Employee ID linked via internal MongoDB `user` `ObjectId` and signs straight into `/employee/dashboard`. Also includes a dedicated Admin Portal login at `/admin` and Admin-created accounts with single-display 14-character temporary passwords.
- **Sectioned Responsive Admin Sidebar**: Organized under `MAIN MENU`, `ASSESSMENT MANAGEMENT` (expandable `Weekly Exams` `/admin/tests` and `Marks & Results` `/admin/results`), `COMPANY MANAGEMENT`, `SYSTEM MANAGEMENT`, and `ACCOUNT`. Supports desktop persistent sidebar, tablet icon-only collapse with tooltips, and mobile slide-in drawer with overlay.
- **Organization & Projects**: Employees (`Current` / `Former History` / `All Records`), Departments, Teams (one active primary team per employee, preserved leadership & membership history), and Projects (admin-managed + employee self-added portfolio projects via `POST /api/projects/my` with protected document uploads/downloads).
- **Marks & Results + Interest & Joining Tracking**: Weekly multi-subject exams with editable `Other` subjects, automatic subject-wise & overall percentage/grade/pass-fail calculation, optional **Academy & Startup Interest** details (`null` distinguishes unrecorded vs `0%`), **Visit / Joining Schedule**, complete role-scoped profile details modal, multi-filter search, and formula-safe CSV export.
- **Governance & Profile**: Versioned Company Policies with automatic acknowledgement reset on material update, Employee Requests, strictly confidential Feedback, deduplicated Notifications, and tabbed **My Profile** (`Personal Information`, `Certificates`, `Account Security`) with protected certificate file uploads.
- **Security & Continuity**: Individual Admin Step-up Security (5 failed attempts → 5-minute lockout), append-only SHA-256 hash-chained Audit History, Owner-only scoped system reset, and AES-256-GCM encrypted Backups with tamper detection, retention controls, minimum-keep policy, and Audit History preservation.

## Quick Start

### 1. Backend (`http://localhost:5000`)
```bash
cd ApexCore_Ops/backend
cp .env.example .env   # Configure MONGODB_URI and unique random secrets
npm install
npm run seed           # Creates initial Owner/Super Admin once
npm run dev
```

### 2. Frontend (`http://localhost:5173`)
```bash
cd ApexCore_Ops/frontend
cp .env.example .env   # Defaults to VITE_API_URL=http://localhost:5000/api
npm install
npm run dev
```

### 3. Build & Automated Tests
```bash
# Backend test suites (9 suites via mongodb-memory-server)
cd ApexCore_Ops/backend
npm test

# Frontend production build
cd ApexCore_Ops/frontend
npm run build
```

## Repository
- **GitHub**: `https://github.com/shaikjailabdin21-alone/employer.git` (branch: `master`)

## Documentation
- [Complete Platform Guide (Employee & Admin)](docs/ApexCore_Ops_Complete_Guide.md)
- [Changelog & Latest Verification Status](docs/CHANGELOG.md)
- [Frontend, Backend & System Architecture](docs/architecture.md)
- [REST API Documentation](docs/api-documentation.md)
- [MongoDB Database Design](docs/database-design.md)
- [Deployment & Verification Guide](docs/deployment-guide.md)
