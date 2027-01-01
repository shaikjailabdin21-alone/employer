const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');
const config = require('../config/environment');
const Certificate = require('../models/Certificate');

describe('Certificates (4-Field Simplified Schema, Upload Security & RBAC)', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('creates, edits, downloads, deletes certificates with only 4 fields, preserves legacy docs, and enforces RBAC', async () => {
    const dept = await createTestDepartment();
    const teamA = await models.Team.create({ name: 'Alpha', code: 'ALP', department: dept._id });

    const admin = await createTestAccount({
      name: 'Admin User', email: 'adm.cert@fl.local', username: 'admin.cert', role: 'admin',
      department: dept, employeeId: 'FL-3001',
    });
    const hr = await createTestAccount({
      name: 'HR User', email: 'hr.cert@fl.local', username: 'hr.cert', role: 'hr',
      department: dept, employeeId: 'FL-3002',
    });
    const empA = await createTestAccount({
      name: 'Emp A', email: 'ea.cert@fl.local', username: 'empa.cert', role: 'employee',
      department: dept, employeeId: 'FL-3003', team: teamA,
    });
    const empB = await createTestAccount({
      name: 'Emp B', email: 'eb.cert@fl.local', username: 'empb.cert', role: 'employee',
      department: dept, employeeId: 'FL-3004',
    });

    // 1. Create certificate with ONLY required Name + Issued By + optional Document + optional Description
    const createRes = await request(app)
      .post('/api/certificates')
      .set('Authorization', `Bearer ${empA.token}`)
      .field('title', 'AWS Cloud Practitioner')
      .field('issuer', 'Amazon Web Services')
      .field('notes', 'Foundational cloud architecture certificate.')
      .attach('file', Buffer.from('%PDF-1.4 test certificate'), { filename: 'aws.pdf', contentType: 'application/pdf' });

    assert.equal(createRes.status, 201);
    const cert = createRes.body.data.certificate;
    assert.equal(cert.title, 'AWS Cloud Practitioner');
    assert.equal(cert.issuer, 'Amazon Web Services');
    assert.equal(cert.notes, 'Foundational cloud architecture certificate.');
    assert.equal(cert.file.originalName, 'aws.pdf');
    assert.equal(cert.issueDate, undefined);
    assert.equal(cert.credentialId, undefined);
    assert.equal(cert.credentialUrl, undefined);

    // 2. Reject unsupported file extensions
    const badExt = await request(app)
      .post('/api/certificates')
      .set('Authorization', `Bearer ${empA.token}`)
      .field('title', 'Bad File Cert')
      .field('issuer', 'Issuer')
      .attach('file', Buffer.from('echo hi'), { filename: 'script.sh', contentType: 'text/plain' });
    assert.equal(badExt.status, 400);

    // 3. Edit certificate preserving existing file when no new file is uploaded
    const editRes = await request(app)
      .patch(`/api/certificates/${cert._id}`)
      .set('Authorization', `Bearer ${empA.token}`)
      .field('title', 'AWS Solutions Architect')
      .field('issuer', 'AWS Training')
      .field('notes', 'Updated description.');
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.data.certificate.title, 'AWS Solutions Architect');
    assert.equal(editRes.body.data.certificate.file.originalName, 'aws.pdf');

    // 4. Unauthorized edit/delete/download blocked
    assert.equal((await request(app).patch(`/api/certificates/${cert._id}`).set('Authorization', `Bearer ${empB.token}`).field('title', 'Hijack')).status, 403);
    assert.equal((await request(app).get(`/api/certificates/${cert._id}/download`).set('Authorization', `Bearer ${empB.token}`)).status, 403);
    assert.equal((await request(app).delete(`/api/certificates/${cert._id}`).set('Authorization', `Bearer ${hr.token}`)).status, 403);

    // 5. Authorized download works for owner, HR, and Admin
    assert.equal((await request(app).get(`/api/certificates/${cert._id}/download`).set('Authorization', `Bearer ${empA.token}`)).status, 200);
    assert.equal((await request(app).get(`/api/certificates/${cert._id}/download`).set('Authorization', `Bearer ${hr.token}`)).status, 200);
    assert.equal((await request(app).get(`/api/certificates/${cert._id}/download`).set('Authorization', `Bearer ${admin.token}`)).status, 200);

    // 6. Legacy certificate record (with old fields) remains preserved in DB and renders cleanly via API & Admin Dashboard stats
    await Certificate.collection.insertOne({
      user: empA.user._id,
      employee: empA.employee._id,
      title: 'Legacy Cert',
      issuer: 'Old Issuer',
      issueDate: new Date('2025-01-01'),
      credentialId: 'LEG-123',
      credentialUrl: 'https://example.com/cert',
      notes: 'Preserved legacy description',
      file: { originalName: '', storedName: '', mimeType: '', sizeBytes: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const listRes = await request(app).get('/api/certificates').set('Authorization', `Bearer ${hr.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.certificates.length, 2);
    const legacyFromDb = await Certificate.collection.findOne({ title: 'Legacy Cert' });
    assert.equal(legacyFromDb.credentialId, 'LEG-123'); // raw legacy data untouched!
    const statsRes = await request(app).get('/api/employees/dashboard-stats').set('Authorization', `Bearer ${admin.token}`);
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.metrics.certificatesCount, 2);

    // 7. Delete cleans up uploaded file safely
    const storedPath = path.resolve(config.certificatesDir, path.basename(cert.file.storedName));
    assert.equal(fs.existsSync(storedPath), true);
    const delRes = await request(app).delete(`/api/certificates/${cert._id}`).set('Authorization', `Bearer ${empA.token}`);
    assert.equal(delRes.status, 200);
    assert.equal(fs.existsSync(storedPath), false);
  });
});
