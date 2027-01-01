const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');
const { hashPassword } = require('../services/passwordService');

describe('Self-Registration (Auto-Approve) & Manual Admin Approval Queue', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('auto-approves and auto-logs in direct registration with jobRole, unique Employee ID, ObjectId link, and supports sign-in after logout', async () => {
    // 1. Direct registration with Full Name, Email, Role (Designer), Password, Confirm Password
    const reg = await request(app).post('/api/auth/register').send({
      name: 'David New',
      email: 'david@fullnesslabs.local',
      jobRole: 'Designer',
      password: 'DavidOriginal@99',
      confirmPassword: 'DavidOriginal@99',
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.approvalStatus, 'approved');
    assert.equal(reg.body.data.isApproved, true);
    assert.equal(reg.body.data.designation, 'Designer');
    assert.equal(reg.body.data.employee.designation, 'Designer');
    assert.equal(reg.body.data.user.role, 'employee'); // RBAC permission role stays employee
    assert.ok(reg.body.data.accessToken);
    assert.ok(reg.headers['set-cookie']);
    assert.ok(reg.body.data.employeeId);
    assert.ok(reg.body.data.username);

    // Token works immediately against /api/auth/me without separate login
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.employee.designation, 'Designer');

    // Invalid job role rejected
    const badRole = await request(app).post('/api/auth/register').send({
      name: 'Bad Role',
      email: 'badrole@fullnesslabs.local',
      jobRole: 'SuperAdmin',
      password: 'pass',
      confirmPassword: 'pass',
    });
    assert.equal(badRole.status, 400);

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      name: 'David Dup',
      email: 'david@fullnesslabs.local',
      jobRole: 'COO',
      password: 'DavidOriginal@99',
      confirmPassword: 'DavidOriginal@99',
    });
    assert.equal(dup.status, 409);

    // Logout, then sign back in with email and password
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    assert.equal(logoutRes.status, 200);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'david@fullnesslabs.local',
      password: 'DavidOriginal@99',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.user.role, 'employee');
    assert.equal(loginRes.body.data.employee.designation, 'Designer');
    assert.equal(loginRes.body.data.employee.employeeId, reg.body.data.employeeId);

    // Verify internal relationship uses MongoDB ObjectId user._id
    const userDoc = await models.User.findOne({ email: 'david@fullnesslabs.local' }).lean();
    const empRecord = await models.Employee.findOne({ employeeId: reg.body.data.employeeId }).lean();
    assert.equal(String(empRecord.user), String(userDoc._id));

    // Verify audit entry written
    const audit = await models.AuditLog.findOne({ action: 'USER_REGISTERED' }).lean();
    assert.ok(audit);
  });

  it('still supports Admin Step-up approval for pending accounts and enforces Employee ID uniqueness', async () => {
    const dept = await createTestDepartment('OPS', 'Operations');
    const admin = await createTestAccount({
      name: 'Admin',
      email: 'admin@fullnesslabs.local',
      username: 'admin',
      stepUpPassword: 'AdminStepUp@123',
      role: 'admin',
      department: dept,
      employeeId: 'FL-0001',
    });

    const pendingUser = await models.User.create({
      name: 'Pending Employee',
      email: 'pending@fullnesslabs.local',
      username: 'pending.emp',
      passwordHash: await hashPassword('PendingPass@1'),
      role: 'employee',
      approvalStatus: 'pending',
      isApproved: false,
      isActive: true,
      accountStatus: 'pending',
    });

    // Pending account blocked until Admin approves
    const blockedLogin = await request(app).post('/api/auth/login').send({
      email: 'pending@fullnesslabs.local',
      password: 'PendingPass@1',
    });
    assert.equal(blockedLogin.status, 403);
    assert.equal(blockedLogin.body.code, 'ACCOUNT_PENDING_APPROVAL');

    // Step-up required
    const noStepUp = await request(app)
      .post(`/api/employees/registrations/${pendingUser._id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        employeeId: 'FL-0050',
        departmentId: String(dept._id),
        designation: 'Analyst',
        joiningDate: '2026-01-15',
      });
    assert.equal(noStepUp.status, 403);

    // Duplicate Employee ID blocked
    const dupEmpId = await request(app)
      .post(`/api/employees/registrations/${pendingUser._id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({
        employeeId: 'FL-0001',
        departmentId: String(dept._id),
        designation: 'Analyst',
        joiningDate: '2026-01-15',
      });
    assert.equal(dupEmpId.status, 409);

    // Proper Step-up approval preserves original password
    const approved = await request(app)
      .post(`/api/employees/registrations/${pendingUser._id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({
        employeeId: 'FL-0050',
        departmentId: String(dept._id),
        designation: 'Operations Analyst',
        joiningDate: '2026-01-15',
      });
    assert.equal(approved.status, 201);

    const finalLogin = await request(app).post('/api/auth/login').send({
      email: 'pending@fullnesslabs.local',
      password: 'PendingPass@1',
    });
    assert.equal(finalLogin.status, 200);
    assert.equal(finalLogin.body.data.employee.employeeId, 'FL-0050');
  });
});
