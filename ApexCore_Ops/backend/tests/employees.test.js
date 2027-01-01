const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');

describe('Teams & Resigned Employee Restrictions', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('enforces single primary team, disables resigned non-Owner, invalidates sessions, clears team/leader, and preserves history', async () => {
    const dept = await createTestDepartment();
    const teamA = await models.Team.create({ name: 'Core Team', code: 'CORE', department: dept._id });
    const teamB = await models.Team.create({ name: 'Cloud Team', code: 'CLD', department: dept._id });

    const admin = await createTestAccount({
      name: 'Owner Admin', email: 'owner@fl.local', username: 'owner',
      role: 'admin', isOwner: true, stepUpPassword: 'OwnerStepUp@123',
      department: dept, employeeId: 'FL-0001',
    });
    const leader = await createTestAccount({
      name: 'Leader', email: 'lead@fl.local', username: 'lead',
      role: 'team_leader', password: 'LeadPassword@1',
      department: dept, employeeId: 'FL-0002', team: teamA,
    });

    // Reassign leader to teamB -> removed from teamA with history preserved
    const reassign = await request(app)
      .post(`/api/teams/${teamB._id}/members`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ employeeId: String(leader.employee._id) });
    assert.equal(reassign.status, 200);

    const oldTeamCheck = await models.Team.findById(teamA._id).lean();
    assert.equal(oldTeamCheck.members.length, 0);
    assert.equal(oldTeamCheck.teamLeader, null);
    assert.ok(oldTeamCheck.formerLeaders.length === 1);

    // Mark employee resigned
    const resign = await request(app)
      .patch(`/api/employees/${leader.employee._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ employmentStatus: 'resigned', resignationReason: 'Relocated' });
    assert.equal(resign.status, 200);

    // Active session immediately invalidated
    const activeCall = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${leader.token}`);
    assert.equal(activeCall.status, 401);

    // Future login rejected
    const futureLogin = await request(app).post('/api/auth/login').send({
      identifier: 'lead',
      password: 'LeadPassword@1',
    });
    assert.equal(futureLogin.status, 403);
    assert.equal(futureLogin.body.code, 'ACCOUNT_DISABLED');

    // Employee record preserved in Former History
    const former = await request(app)
      .get('/api/employees?view=former')
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(former.body.data.employees.length, 1);
    assert.equal(former.body.data.employees[0].employeeId, 'FL-0002');
    assert.equal(former.body.data.employees[0].primaryTeam, null);

    // Cannot add resigned employee back to an active team
    const blockedReassign = await request(app)
      .post(`/api/teams/${teamA._id}/members`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ employeeId: String(leader.employee._id) });
    assert.equal(blockedReassign.status, 400);
    assert.equal(blockedReassign.body.code, 'EMPLOYEE_INACTIVE');

    // Owner cannot be resigned
    const ownerResign = await request(app)
      .patch(`/api/employees/${admin.employee._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('X-Step-Up-Password', admin.stepUpPassword)
      .send({ employmentStatus: 'resigned' });
    assert.equal(ownerResign.status, 400);
  });
});
