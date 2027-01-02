const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');

describe('Project Access, Protected Documents & Membership History', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('restricts unassigned employees, protects documents, and preserves historical memberships', async () => {
    const dept = await createTestDepartment();
    const admin = await createTestAccount({
      name: 'Admin', email: 'a@fl.local', username: 'admin', role: 'admin',
      stepUpPassword: 'StepUp@123', department: dept, employeeId: 'FL-0001',
    });
    const assigned = await createTestAccount({
      name: 'Assigned Emp', email: 'in@fl.local', username: 'inemp', role: 'employee',
      department: dept, employeeId: 'FL-0002',
    });
    const unassigned = await createTestAccount({
      name: 'Outside Emp', email: 'out@fl.local', username: 'outemp', role: 'employee',
      department: dept, employeeId: 'FL-0003',
    });

    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        name: 'Project Apollo',
        code: 'PRJ-APOLLO',
        description: 'Confidential launch',
        status: 'active',
        memberIds: [String(assigned.employee._id)],
      });
    assert.equal(createRes.status, 201);
    const projectId = createRes.body.data.project._id;

    // Upload protected document
    const uploadRes = await request(app)
      .post(`/api/projects/${projectId}/documents`)
      .set('Authorization', `Bearer ${admin.token}`)
      .attach('document', Buffer.from('SECRET BLUEPRINT CONTENT'), 'blueprint.txt');
    assert.equal(uploadRes.status, 201);
    const docId = uploadRes.body.data.document._id;

    // Assigned employee CAN view & download
    assert.equal((await request(app).get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${assigned.token}`)).status, 200);
    const dlOk = await request(app)
      .get(`/api/projects/${projectId}/documents/${docId}/download`)
      .set('Authorization', `Bearer ${assigned.token}`);
    assert.equal(dlOk.status, 200);

    // Unassigned employee BLOCKED from project & document download
    assert.equal((await request(app).get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${unassigned.token}`)).status, 403);
    assert.equal((await request(app).get(`/api/projects/${projectId}/documents/${docId}/download`).set('Authorization', `Bearer ${unassigned.token}`)).status, 403);

    // Remove assigned employee -> historical membership row preserved!
    const rem = await request(app)
      .delete(`/api/projects/${projectId}/members/${assigned.employee._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'phase_complete' });
    assert.equal(rem.status, 200);

    const hist = await models.ProjectMembership.find({ project: projectId, employee: assigned.employee._id }).lean();
    assert.equal(hist.length, 1);
    assert.equal(hist[0].status, 'removed');
    assert.ok(hist[0].leftAt);
  });

  it('allows employees to add their own project with role, purpose, technologies, description, GitHub URL, and project URL', async () => {
    const dept = await createTestDepartment();
    const emp = await createTestAccount({
      name: 'Dev User', email: 'dev@fl.local', username: 'devuser', role: 'employee',
      department: dept, employeeId: 'FL-0010',
    });
    const other = await createTestAccount({
      name: 'Other User', email: 'other@fl.local', username: 'otheruser', role: 'employee',
      department: dept, employeeId: 'FL-0011',
    });

    // Reject javascript: URLs
    const badUrl = await request(app)
      .post('/api/projects/my')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({
        name: 'Bad Link Project',
        projectRole: 'Developer',
        purpose: 'Test URL validation',
        githubUrl: 'javascript:alert(1)',
      });
    assert.equal(badUrl.status, 400);
    assert.equal(badUrl.body.code, 'INVALID_URL');

    const created = await request(app)
      .post('/api/projects/my')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({
        name: 'ApexCore UI Revamp',
        projectRole: 'Developer',
        purpose: 'Modernize internal operations dashboard',
        technologies: ['React', 'Vite', 'MongoDB'],
        description: 'Built responsive dashboards and charts.',
        githubUrl: 'https://github.com/fullnesslabs/apexcore-ui',
        projectUrl: 'https://apexcore.example.com',
        status: 'active',
      });
    assert.equal(created.status, 201);
    const p = created.body.data.project;
    assert.equal(p.projectRole, 'Developer');
    assert.equal(p.purpose, 'Modernize internal operations dashboard');
    assert.deepEqual(p.technologies, ['React', 'Vite', 'MongoDB']);
    assert.equal(p.githubUrl, 'https://github.com/fullnesslabs/apexcore-ui');
    assert.equal(p.projectUrl, 'https://apexcore.example.com');

    // Creator sees it in list; unrelated employee still blocked (403)
    const listOwn = await request(app).get('/api/projects').set('Authorization', `Bearer ${emp.token}`);
    assert.equal(listOwn.body.data.projects.length, 1);
    assert.equal((await request(app).get(`/api/projects/${p._id}`).set('Authorization', `Bearer ${other.token}`)).status, 403);

    // Search with regex metacharacters (e.g. C++, [draft]) must NOT throw 500
    const specialSearch = await request(app)
      .get('/api/projects?search=' + encodeURIComponent('C++ (v2) [test]'))
      .set('Authorization', `Bearer ${emp.token}`);
    assert.equal(specialSearch.status, 200);
    assert.equal(specialSearch.body.data.projects.length, 0);

    // Search by technology works cleanly
    const techSearch = await request(app)
      .get('/api/projects?search=MongoDB')
      .set('Authorization', `Bearer ${emp.token}`);
    assert.equal(techSearch.status, 200);
    assert.equal(techSearch.body.data.projects.length, 1);
  });
});
