# REST API Documentation

Base URL: `http://localhost:5000/api`

Standard success envelope:
```json
{ "success": true, "message": "...", "data": {}, "meta": {} }
```

Standard error envelope:
```json
{ "success": false, "code": "ERROR_CODE", "message": "...", "errors": [] }
```

## Headers
- `Authorization: Bearer <accessToken>` (optional when HttpOnly `apex_access` cookie is present)
- `X-Step-Up-Token: <stepUpToken>` or `X-Step-Up-Password: <secret>` (required on sensitive Admin write/download/restore/delete endpoints)

## Complete Route Reference (16 Mounted Modules + Index/Health)

| Base Path | Key Endpoints | Auth / Roles | Purpose & Notes |
|---|---|---|---|
| `/` & `/api` & `/api/` | `GET /`, `GET /api`, `GET /api/` | Public | Service info, DB connection state, endpoint index (`GET /favicon.ico` returns `204`) |
| `/api/health` | `GET /api/health` | Public | Readiness check (`200` when MongoDB connected, `503` otherwise) |
| `/api/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /logout-all`, `GET /me`, `POST /change-password` | Mixed | Direct registration (Full Name, Email, `jobRole` in `Designer`/`Developer`/`CO`/`COO`, Password 1–128 chars — auto-approved & auto-logged in as `employee`), login, session refresh, logout, password change (no OTP / no email verification / no forgot password) |
| `/api/users` | `GET /`, `POST /`, `PATCH /:id` | `admin` | User listing, Admin-provisioned account creation (returns 14-char temp password once), status/role changes (`Step-up`) |
| `/api/employees` | `GET /dashboard-stats`, `GET /me`, `PATCH /me`, `GET /registrations`, `POST /registrations/:userId/approve`, `POST /registrations/:userId/reject`, `GET /`, `GET /:id`, `POST /`, `PATCH /:id` | Scoped | Role-specific live MongoDB analytics (includes `roleSummary`, `recentCertificates`, `projectStatuses`), self-service profile, registration review (`Step-up`), directory (`current`/`former`/`all`), create/update/resign (`Step-up`). Team Leader results strip private contact/interest/schedule/notes fields |
| `/api/departments` | `GET /`, `POST /`, `PATCH /:id` | `admin`, `hr`, `team_leader` | List departments with live counts (`?includeArchived=true`); create/update (`admin` + `Step-up`) |
| `/api/teams` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/members`, `DELETE /:id/members/:employeeId` | Scoped | View authorized teams & history; create/update (`admin` + `Step-up`); assign/remove member (enforces single active primary team, blocks resigned) |
| `/api/projects` | `GET /`, `POST /my`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/members`, `DELETE /:id/members/:employeeId`, `POST /:id/documents`, `GET /:id/documents/:docId/download`, `DELETE /:id/documents/:docId` | Scoped | Any authenticated employee can add portfolio projects via `POST /my` (`name`, `role`/`projectRole`, `purpose`, `technologies`, `status`, `description`, `githubUrl`, `projectUrl`). Protected binary document upload/download; delete requires `admin` + `Step-up` |
| `/api/certificates` | `GET /`, `POST /`, `PATCH /:id`, `GET /:id/download`, `DELETE /:id` | Owner, `admin`, `hr` (TL team-scoped read) | 4 fields only (`title` Certificate Name*, `issuer` Issued By*, optional `file` PDF/PNG/JPG/WEBP/DOC/DOCX max 10 MB, optional `notes`/`description`). Protected download; create/edit/delete restricted to owner or `admin` |
| `/api/tests` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id` | Auth (`admin` writes) | Weekly multi-subject exams with per-subject topics, passing marks, and editable `Other` subject flag |
| `/api/results` | `GET /`, `GET /export`, `GET /employee/:employeeId/profile`, `PATCH /employee/:employeeId/assessment-profile`, `POST /select-subjects`, `POST /marks` | Scoped | `GET /`: filters by `testId`, `employeeId`, `status`, `department`, `team`, `subject`, `resultOutcome` (`pass`/`fail`), `search`; enriches subject-wise `percentage` for historical records; enforces per-role field projections. `PATCH /employee/:employeeId/assessment-profile` (**Admin only**): updates `academyStartupInterest` & `visitJoiningSchedule` on existing `Employee` (`null` preserves unrecorded vs `0%`). `GET /export` (**Admin & HR only**): formula-safe CSV download with audit log |
| `/api/policies` | `GET /`, `GET /:id/acknowledgements`, `POST /`, `PATCH /:id`, `POST /:id/acknowledge` | Scoped | Versioned policies; material updates bump version and reset active acknowledgement compliance (`admin` + `Step-up` writes) |
| `/api/requests` | `GET /`, `POST /`, `PATCH /:id/respond` | Scoped | Own requests for all roles; company-wide (`?scope=all`) and responses strictly for `admin` |
| `/api/feedback` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id/review` | Confidential | Strictly restricted to submitter and `admin`; message content never written into Audit Log descriptions |
| `/api/notifications` | `GET /`, `GET /unread-count`, `PATCH /read-all`, `PATCH /:id/read` | Authenticated | Notification history, unread counter, read controls with unread deduplication |
| `/api/security` | `GET /status`, `POST /step-up/setup`, `POST /step-up/change`, `POST /step-up/verify`, `POST /system-reset` | `admin` (`isOwner` reset) | Step-up configuration/rotation/verification (5-attempt lockout), audit chain integrity status, Owner-only scoped system reset preserving `AuditLog` |
| `/api/audit` | `GET /`, `GET /verify-integrity`, `GET /:id` | `admin` | Strictly read-only append-only Audit History listing, inspection, and SHA-256 hash-chain verification |
| `/api/backups` | `GET /`, `POST /`, `POST /:id/verify`, `POST /:id/restore`, `GET /:id/download`, `PATCH /:id/retention`, `DELETE /:id` | `admin` | AES-256-GCM backup creation, tamper verification, protected download, safe restore (`pre_restore` snapshot + Audit preservation), retention toggle, min-keep delete (`Step-up` on sensitive actions) |
