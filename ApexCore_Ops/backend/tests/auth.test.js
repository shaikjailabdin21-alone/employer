const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');

describe('Authentication & Password Lifecycle', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('logs in via email or username and rejects invalid credentials', async () => {
    const dept = await createTestDepartment();
    await createTestAccount({
      name: 'Alice Admin',
      email: 'alice@fullnesslabs.local',
      username: 'alice.admin',
      password: 'StrongPassword@1',
      stepUpPassword: 'StepUpSecret@1',
      role: 'admin',
      isOwner: true,
      department: dept,
      employeeId: 'FL-0001',
    });

    const bad = await request(app).post('/api/auth/login').send({
      identifier: 'alice@fullnesslabs.local',
      password: 'WrongPassword@1',
    });
    assert.equal(bad.status, 401);

    const byEmail = await request(app).post('/api/auth/login').send({
      identifier: 'alice@fullnesslabs.local',
      password: 'StrongPassword@1',
    });
    assert.equal(byEmail.status, 200);
    assert.equal(byEmail.body.data.user.role, 'admin');

    const byUsername = await request(app).post('/api/auth/login').send({
      identifier: 'alice.admin',
      password: 'StrongPassword@1',
    });
    assert.equal(byUsername.status, 200);
    assert.ok(byUsername.body.data.accessToken);
  });

  it('enforces single-display 14-char temp password workflow and mandatory first-login change', async () => {
    const dept = await createTestDepartment();
    const admin = await createTestAccount({
      name: 'Admin User',
      email: 'admin@fullnesslabs.local',
      username: 'admin',
      stepUpPassword: 'AdminStepUp@99',
      role: 'admin',
      department: dept,
      employeeId: 'FL-0001',
    });

    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({
        name: 'Bob Temp',
        email: 'bob@fullnesslabs.local',
        username: 'bob.temp',
        role: 'employee',
      });

    assert.equal(created.status, 201);
    const tempPassword = created.body.data.temporaryPassword;
    assert.equal(tempPassword.length, 14);

    // Ensure temp password is NOT stored in list responses or audit logs
    const listRes = await request(app).get('/api/users').set('Authorization', `Bearer ${admin.token}`);
    assert.ok(!JSON.stringify(listRes.body).includes(tempPassword));
    const audits = await models.AuditLog.find().lean();
    assert.ok(!JSON.stringify(audits).includes(tempPassword));

    // Login with temp password
    const tempLogin = await request(app).post('/api/auth/login').send({
      identifier: 'bob.temp',
      password: tempPassword,
    });
    assert.equal(tempLogin.status, 200);
    assert.equal(tempLogin.body.data.mustChangePassword, true);

    // Blocked from normal APIs until password changed
    const blocked = await request(app)
      .get('/api/employees/me')
      .set('Authorization', `Bearer ${tempLogin.body.data.accessToken}`);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED');

    // Change permanent password
    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${tempLogin.body.data.accessToken}`)
      .send({
        currentPassword: tempPassword,
        newPassword: 'BobPermanent@2026',
        confirmPassword: 'BobPermanent@2026',
      });
    assert.equal(changeRes.status, 200);

    // Old temp password is now INVALID
    const oldTempAttempt = await request(app).post('/api/auth/login').send({
      identifier: 'bob.temp',
      password: tempPassword,
    });
    assert.equal(oldTempAttempt.status, 401);

    // Old access token invalidated by sessionVersion bump
    const oldTokenCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempLogin.body.data.accessToken}`);
    assert.equal(oldTokenCheck.status, 401);
    assert.equal(oldTokenCheck.body.code, 'SESSION_INVALIDATED');

    // New permanent password succeeds
    const newLogin = await request(app).post('/api/auth/login').send({
      identifier: 'bob.temp',
      password: 'BobPermanent@2026',
    });
    assert.equal(newLogin.status, 200);
    assert.equal(newLogin.body.data.mustChangePassword, false);
  });

  it('does not expose OTP, email-verification, forgot-password, or reset-password endpoints', async () => {
    assert.equal((await request(app).post('/api/auth/verify-email').send({})).status, 404);
    assert.equal((await request(app).post('/api/auth/resend-otp').send({})).status, 404);
    assert.equal((await request(app).post('/api/auth/forgot-password').send({})).status, 404);
    assert.equal((await request(app).post('/api/auth/reset-password').send({})).status, 404);
  });
});
