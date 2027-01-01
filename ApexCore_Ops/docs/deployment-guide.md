# Deployment & Verification Guide

**Repository:** `https://github.com/shaikjailabdin21-alone/employer.git` (branch: `master`)

## Prerequisites
- **Node.js** 20+ (backend uses CommonJS, frontend uses ESM via Vite 6)
- **MongoDB** 6+ (local `mongodb://127.0.0.1:27017/apexcore_ops` or **MongoDB Atlas** URI with your server IP whitelisted)
- **SMTP** credentials (optional — used for registration decision/notification emails; not required for login or registration since OTP is removed)

## 1. Backend Configuration & Startup
Copy `backend/.env.example` to `backend/.env` and generate strong unique secrets:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Key environment variables:
- `NODE_ENV=production`
- `PORT=5000`
- `MONGODB_URI=<your-mongodb-uri-including-/apexcore_ops>`
- `JWT_SECRET`, `JWT_REFRESH_SECRET`, `BACKUP_ENCRYPTION_KEY` (all distinct; 64-hex-char key recommended for AES-256-GCM backups)
- `BCRYPT_SALT_ROUNDS=12`
- `CLIENT_URL=https://ops.yourdomain.com` (comma-separated origins allowed for CORS)
- `BACKUP_SCHEDULE_ENABLED=true`, `BACKUP_CRON=0 2 * * *`, `BACKUP_MIN_KEEP=3`, `BACKUP_RETENTION_DAYS=30`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (optional)

Start commands:
```bash
cd ApexCore_Ops/backend
npm install
npm run seed   # Bootstraps initial Owner/Super Admin once
npm start      # Production (use npm run dev for nodemon in development)
```

> **MongoDB Atlas Tip**: If startup fails with `SSL alert number 80` or IP whitelist error, add your server's current outbound IP address in MongoDB Atlas → **Network Access**, and confirm `/apexcore_ops` is included in `MONGODB_URI`.

## 2. Frontend Build & Hosting
Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL=https://api.yourdomain.com/api`.
```bash
cd ApexCore_Ops/frontend
npm install
npm run build
```
Serve `frontend/dist/` behind Nginx, Caddy, or a static host with SPA fallback (`try_files $uri /index.html;`).

## 3. Automated Testing (9 Backend Suites)
```bash
cd ApexCore_Ops/backend
npm test
```
Suites included in `backend/tests/`:
- `auth.test.js`
- `registration.test.js`
- `roles.test.js`
- `employees.test.js`
- `projects.test.js`
- `results.test.js`
- `notifications.test.js`
- `security.test.js`
- `backups.test.js`

*(If running in an offline environment where `mongodb-memory-server` has a cached binary, set `MONGOMS_SYSTEM_BINARY=/path/to/mongod` before running `node --test --test-force-exit ...`.)*

## 4. Production Security Checklist
- [ ] Run backend strictly behind HTTPS so `Secure` HttpOnly cookies are enforced.
- [ ] Store `backend/backups/` and `backend/uploads/` (`projects/`, `certificates/`) on encrypted, non-public persistent storage.
- [ ] Configure off-host backup replication and store `BACKUP_ENCRYPTION_KEY` in a secrets manager.
- [ ] Tighten `PASSWORD_POLICY_REGEX` in `backend/utils/constants.js` if company compliance requires character-class complexity (currently configured for 1–128 chars per user requirement).
- [ ] Configure individual Admin **Step-up Security** under `/admin/security` immediately after first Admin login.
- [ ] Verify SMTP status (if used) and Audit Hash Chain integrity in Admin Security Settings & Audit History.
