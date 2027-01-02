const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  request,
  setupTestDB,
  teardownTestDB,
  clearAllCollections,
  createTestDepartment,
  createTestAccount,
  app,
} = require('./helpers');
const { mapDesignationToRole, getHomeRouteForRole } = require('../utils/permissions');

describe('Multi-Role RBAC (CEO, COO, Admin, Designer, Developer, Employee, Support Staff)', () => {
  before(async () => {
    await setupTestDB();
  });

  after(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearAllCollections();
  });

  it('returns verified homeRoute and permissions on login and blocks self-registration privilege escalation', async () => {
    // Self-registration requesting CEO jobRole MUST still receive safe employee system role
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Self Reg Exec',
      email: 'selfceo@fl.local',
      jobRole: 'CEO',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.user.role, 'employee');
    assert.equal(reg.body.data.user.homeRoute, '/employee/dashboard');
    assert.ok(!reg.body.data.user.permissions.includes('dashboard:ceo'));

    // Safe designation mapper never escalates ambiguous strings
    assert.equal(mapDesignationToRole('CEO'), 'ceo');
    assert.equal(mapDesignationToRole('Chief Operating Officer'), 'coo');
    assert.equal(mapDesignationToRole('UI/UX Designer'), 'designer');
    assert.equal(mapDesignationToRole('Full Stack Developer'), 'developer');
    assert.equal(mapDesignationToRole('Support Staff'), 'support_staff');
    assert.equal(mapDesignationToRole('Unknown Mystery Title'), 'employee');
    assert.equal(mapDesignationToRole('CO'), 'employee');
    assert.equal(getHomeRouteForRole('support_staff'), '/support/dashboard');
  });

  it('enforces backend RBAC, attendance, task workflows, and private data isolation across all 7 roles', async () => {
    const dept = await createTestDepartment('ENG', 'Engineering');

    const admin = await createTestAccount({ name: 'Admin', email: 'admin@fl.local', username: 'admin', role: 'admin', department: dept, employeeId: 'FL-0001', stepUpPassword: 'StepUp@123' });
    const ceo = await createTestAccount({ name: 'CEO', email: 'ceo@fl.local', username: 'ceo', role: 'ceo', department: dept, employeeId: 'FL-0002' });
    const coo = await createTestAccount({ name: 'COO', email: 'coo@fl.local', username: 'coo', role: 'coo', department: dept, employeeId: 'FL-0003' });
    const designer = await createTestAccount({ name: 'Designer', email: 'des@fl.local', username: 'designer', role: 'designer', department: dept, employeeId: 'FL-0004' });
    const developer = await createTestAccount({ name: 'Developer', email: 'dev@fl.local', username: 'developer', role: 'developer', department: dept, employeeId: 'FL-0005' });
    const employee = await createTestAccount({ name: 'Employee', email: 'emp@fl.local', username: 'employee', role: 'employee', department: dept, employeeId: 'FL-0006' });
    const support = await createTestAccount({ name: 'Support', email: 'sup@fl.local', username: 'support', role: 'support_staff', department: dept, employeeId: 'FL-0007' });

    // Check /api/auth/me returns exact homeRoute for each role
    const expectedRoutes = [
      [admin, '/admin/dashboard'],
      [ceo, '/ceo/dashboard'],
      [coo, '/coo/dashboard'],
      [designer, '/designer/dashboard'],
      [developer, '/developer/dashboard'],
      [employee, '/employee/dashboard'],
      [support, '/support/dashboard'],
    ];
    for (const [acct, route] of expectedRoutes) {
      const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${acct.token}`);
      assert.equal(me.status, 200);
      assert.equal(me.body.data.user.homeRoute, route);
    }

    // Admin-only endpoints strictly blocked for CEO, COO, Designer, Developer, Employee, Support
    for (const nonAdmin of [ceo, coo, designer, developer, employee, support]) {
      assert.equal((await request(app).get('/api/users').set('Authorization', `Bearer ${nonAdmin.token}`)).status, 403);
      assert.equal((await request(app).get('/api/audit').set('Authorization', `Bearer ${nonAdmin.token}`)).status, 403);
      assert.equal((await request(app).get('/api/backups').set('Authorization', `Bearer ${nonAdmin.token}`)).status, 403);
      assert.equal((await request(app).get('/api/security/status').set('Authorization', `Bearer ${nonAdmin.token}`)).status, 403);
    }

    // Company-wide read allowed for CEO & COO; blocked for Designer, Developer, Employee, Support
    assert.equal((await request(app).get('/api/employees').set('Authorization', `Bearer ${ceo.token}`)).status, 200);
    assert.equal((await request(app).get('/api/employees').set('Authorization', `Bearer ${coo.token}`)).status, 200);
    assert.equal((await request(app).get('/api/employees/leadership').set('Authorization', `Bearer ${ceo.token}`)).status, 200);
    for (const selfRole of [designer, developer, employee, support]) {
      assert.equal((await request(app).get('/api/employees').set('Authorization', `Bearer ${selfRole.token}`)).status, 403);
      assert.equal((await request(app).get('/api/employees/leadership').set('Authorization', `Bearer ${selfRole.token}`)).status, 403);
      // Cannot view another employee record
      assert.equal((await request(app).get(`/api/employees/${admin.employee._id}`).set('Authorization', `Bearer ${selfRole.token}`)).status, 403);
    }

    // Attendance self check-in/out + company-wide visibility & COO management
    const ci = await request(app).post('/api/attendance/check-in').set('Authorization', `Bearer ${support.token}`).send({ workMode: 'onsite' });
    assert.equal(ci.status, 201);
    const dupCi = await request(app).post('/api/attendance/check-in').set('Authorization', `Bearer ${support.token}`).send({ workMode: 'onsite' });
    assert.equal(dupCi.status, 409);
    const co = await request(app).post('/api/attendance/check-out').set('Authorization', `Bearer ${support.token}`).send({});
    assert.equal(co.status, 200);

    assert.equal((await request(app).get('/api/attendance').set('Authorization', `Bearer ${ceo.token}`)).status, 200);
    assert.equal((await request(app).get('/api/attendance').set('Authorization', `Bearer ${coo.token}`)).status, 200);
    assert.equal((await request(app).get('/api/attendance').set('Authorization', `Bearer ${support.token}`)).status, 403);
    assert.equal(
      (await request(app).post('/api/attendance').set('Authorization', `Bearer ${ceo.token}`).send({ employeeId: String(support.employee._id), date: '2027-01-02', status: 'present' })).status,
      403
    );

    // COO assigns design task; Designer updates own task; Developer CANNOT update Designer's task
    const createdTask = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${coo.token}`)
      .send({
        title: 'Hero Banner Redesign',
        category: 'design',
        assignedToEmployeeId: String(designer.employee._id),
      });
    assert.equal(createdTask.status, 201);
    const taskId = createdTask.body.data.task._id;

    // CEO can read tasks but cannot create/assign
    assert.equal((await request(app).get('/api/tasks').set('Authorization', `Bearer ${ceo.token}`)).status, 200);
    assert.equal((await request(app).post('/api/tasks').set('Authorization', `Bearer ${ceo.token}`).send({ title: 'X', assignedToEmployeeId: String(designer.employee._id) })).status, 403);

    // Designer submits work cleanly
    const submitRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${designer.token}`)
      .send({ status: 'submitted', progress: 90, submissionUrl: 'https://figma.com/file/abc', submissionNotes: 'Ready for review' });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.data.task.status, 'submitted');

    // Developer CANNOT modify Designer's task
    const crossUpdate = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${developer.token}`)
      .send({ status: 'completed' });
    assert.equal(crossUpdate.status, 403);

    // Role change via Admin User Management revokes old session token
    const promote = await request(app)
      .patch(`/api/users/${employee.user._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ role: 'developer' });
    assert.equal(promote.status, 200);
    assert.equal(promote.body.data.user.role, 'developer');

    // Old token invalidated immediately after role change
    const stale = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${employee.token}`);
    assert.equal(stale.status, 401);
  });
});
