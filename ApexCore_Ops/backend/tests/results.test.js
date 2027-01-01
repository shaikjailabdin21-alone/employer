const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  app, request, setupTestDB, clearAllCollections, teardownTestDB,
  createTestDepartment, createTestAccount, models,
} = require('./helpers');

describe('Marks & Results, Interest Details, Visit Schedule & RBAC', () => {
  before(setupTestDB);
  after(teardownTestDB);
  beforeEach(clearAllCollections);

  it('auto-calculates subject-wise percentages, preserves null vs 0% interest, enforces RBAC, and exports CSV safely', async () => {
    const dept = await createTestDepartment();
    const teamA = await models.Team.create({ name: 'Alpha', code: 'ALP', department: dept._id });

    const admin = await createTestAccount({
      name: 'Admin User', email: 'adm@fl.local', username: 'admin.res', role: 'admin',
      department: dept, employeeId: 'FL-2001',
    });
    const hr = await createTestAccount({
      name: 'HR User', email: 'hr@fl.local', username: 'hr.res', role: 'hr',
      department: dept, employeeId: 'FL-2002',
    });
    const tl = await createTestAccount({
      name: 'TL User', email: 'tl@fl.local', username: 'tl.res', role: 'team_leader',
      department: dept, employeeId: 'FL-2003', team: teamA,
    });
    const emp = await createTestAccount({
      name: '=Formula Student', email: 'stu@fl.local', username: 'stu.res', role: 'employee',
      department: dept, employeeId: 'FL-2004', team: teamA,
    });
    await models.Employee.findByIdAndUpdate(emp.employee._id, {
      phone: '9876543210',
      address: '123 Private Lane',
      notes: 'Confidential admin note',
    });

    const testRes = await request(app)
      .post('/api/tests')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Week 4 Assessment',
        code: 'WK-04',
        weekNumber: 4,
        testDate: '2027-01-05',
        status: 'published',
        subjects: [
          { name: 'React', topics: ['Hooks'], maxMarks: 100, passingMarks: 40 },
          { name: 'Node', topics: ['Express'], maxMarks: 50, passingMarks: 20 },
        ],
      });
    assert.equal(testRes.status, 201);
    const exam = testRes.body.data.test;

    // 1. Admin enters marks & publishes -> subject percentages & totals auto-calculate
    const marksRes = await request(app)
      .post('/api/results/marks')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        testId: exam._id,
        employeeId: emp.employee._id,
        publish: true,
        overallRemarks: 'Strong progress',
        subjectScores: [
          { subjectId: exam.subjects[0]._id, subjectName: 'React', marksObtained: 85, maxMarks: 100, passingMarks: 40 },
          { subjectId: exam.subjects[1]._id, subjectName: 'Node', marksObtained: 40, maxMarks: 50, passingMarks: 20 },
        ],
      });
    assert.equal(marksRes.status, 200);
    const saved = marksRes.body.data.result;
    assert.equal(saved.subjectScores[0].percentage, 85);
    assert.equal(saved.subjectScores[1].percentage, 80);
    assert.equal(saved.totalObtained, 125);
    assert.equal(saved.totalMax, 150);
    assert.equal(saved.percentage, 83.33);
    assert.equal(saved.grade, 'A');
    assert.equal(saved.passed, true);

    // 2. Unrecorded Academy/Startup interest stays null (not coerced to 0)
    const beforeInterest = await request(app)
      .get('/api/results')
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(beforeInterest.status, 200);
    assert.equal(beforeInterest.body.data.results[0].employee.academyStartupInterest?.academyInterestPercent ?? null, null);
    assert.equal(beforeInterest.body.data.results[0].employee.academyStartupInterest?.startupInterestPercent ?? null, null);

    // 3. Non-admin cannot update interest/schedule
    const forbiddenUpdate = await request(app)
      .patch(`/api/results/employee/${emp.employee._id}/assessment-profile`)
      .set('Authorization', `Bearer ${hr.token}`)
      .send({ academyStartupInterest: { academyInterestPercent: 90 } });
    assert.equal(forbiddenUpdate.status, 403);

    // 4. Admin updates interest (including explicit 0%) and visit/joining schedule on existing Employee (no duplicate!)
    const empCountBefore = await models.Employee.countDocuments();
    const profUpdate = await request(app)
      .patch(`/api/results/employee/${emp.employee._id}/assessment-profile`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        academyStartupInterest: {
          academyInterestPercent: 0,
          startupInterestPercent: 92.5,
          interestLevel: 'very_high',
          careerPreferences: 'Startup product engineer',
          areasOfInterest: ['Full-Stack', 'AI'],
          notes: 'Internal admin interest note',
        },
        visitJoiningSchedule: {
          expectedVisitDate: '2027-01-12',
          expectedArrivalTime: '10:30',
          status: 'confirmed',
          notes: 'Campus lobby check-in',
        },
      });
    assert.equal(profUpdate.status, 200);
    assert.equal(await models.Employee.countDocuments(), empCountBefore);
    assert.equal(profUpdate.body.data.employee.academyStartupInterest.academyInterestPercent, 0);
    assert.equal(profUpdate.body.data.employee.academyStartupInterest.startupInterestPercent, 92.5);
    assert.equal(profUpdate.body.data.employee.visitJoiningSchedule.status, 'confirmed');

    // 5. Team Leader sees published result ONLY with safe summary fields (no phone/address/interest/schedule/notes)
    const tlList = await request(app).get('/api/results').set('Authorization', `Bearer ${tl.token}`);
    assert.equal(tlList.status, 200);
    const tlEmp = tlList.body.data.results[0].employee;
    assert.equal(tlEmp.phone, undefined);
    assert.equal(tlEmp.address, undefined);
    assert.equal(tlEmp.notes, undefined);
    assert.equal(tlEmp.academyStartupInterest, undefined);
    assert.equal(tlEmp.visitJoiningSchedule, undefined);

    // 6. Employee sees own marks + interest/schedule WITHOUT internal Admin notes
    const empList = await request(app).get('/api/results').set('Authorization', `Bearer ${emp.token}`);
    assert.equal(empList.status, 200);
    const selfEmp = empList.body.data.results[0].employee;
    assert.equal(selfEmp.notes, undefined);
    assert.equal(selfEmp.academyStartupInterest.startupInterestPercent, 92.5);
    assert.equal(selfEmp.academyStartupInterest.notes, undefined);
    assert.equal(selfEmp.visitJoiningSchedule.notes, undefined);

    // 7. CSV export allowed for Admin & HR (formula-injection escaped), denied for Team Leader & Employee
    assert.equal((await request(app).get('/api/results/export').set('Authorization', `Bearer ${tl.token}`)).status, 403);
    assert.equal((await request(app).get('/api/results/export').set('Authorization', `Bearer ${emp.token}`)).status, 403);
    const csvRes = await request(app).get('/api/results/export').set('Authorization', `Bearer ${hr.token}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.text, /"'=Formula Student"/);
    assert.match(csvRes.text, /React: 85\/100 \(85%\)/);
    assert.match(csvRes.text, /"92\.5"/);
  });
});
