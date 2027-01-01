const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');
const { createNotification } = require('../services/notificationService');

describe('Notifications & Unread Deduplication', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('notifies assigned members & team leaders, excludes unassigned employees, and deduplicates unread alerts', async () => {
    const dept = await createTestDepartment();
    const teamA = await models.Team.create({ name: 'Alpha', code: 'ALP', department: dept._id });
    const admin = await createTestAccount({
      name: 'Admin', email: 'a@fl.local', username: 'admin', role: 'admin',
      stepUpPassword: 'StepUp@123', department: dept, employeeId: 'FL-0001',
    });
    const tl = await createTestAccount({
      name: 'TL', email: 'tl@fl.local', username: 'tl.user', role: 'team_leader',
      department: dept, employeeId: 'FL-0002', team: teamA,
    });
    const unassigned = await createTestAccount({
      name: 'Unassigned', email: 'u@fl.local', username: 'unassigned.user', role: 'employee',
      department: dept, employeeId: 'FL-0003',
    });

    const proj = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Phoenix', code: 'PHX', teamIds: [String(teamA._id)] });
    assert.equal(proj.status, 201);

    // Team Leader notified; unassigned employee NOT notified
    const tlNotifs = await models.Notification.find({ recipient: tl.user._id }).lean();
    const uNotifs = await models.Notification.find({ recipient: unassigned.user._id }).lean();
    assert.equal(tlNotifs.length, 1);
    assert.equal(uNotifs.length, 0);

    // Deduplication on identical unread notification
    const dup1 = await createNotification({
      recipientId: tl.user._id,
      category: 'project',
      title: `Assigned to Project: Phoenix`,
      message: 'Duplicate check',
      targetType: 'project',
      targetId: String(proj.body.data.project._id),
    });
    assert.equal(dup1.deduplicated, true);

    const countAfterDup = await models.Notification.countDocuments({ recipient: tl.user._id, isRead: false });
    assert.equal(countAfterDup, 1);

    // Mark as read
    const readRes = await request(app)
      .patch(`/api/notifications/${tlNotifs[0]._id}/read`)
      .set('Authorization', `Bearer ${tl.token}`);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.data.unreadCount, 0);
  });
});
