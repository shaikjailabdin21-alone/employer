process.env.NODE_ENV = 'test';
process.env.BCRYPT_SALT_ROUNDS = '4'; // Fast deterministic hashing strictly in automated test suite
process.env.BACKUP_MIN_KEEP = '2';

const path = require('path');
const fs = require('fs');
const os = require('os');
const mongoose = require('mongoose');
const request = require('supertest');

// Isolated temp backup directory for tests
const testBackupDir = path.join(os.tmpdir(), `apexcore-test-backups-${process.pid}`);
process.env.BACKUP_DIR = testBackupDir;
if (!fs.existsSync(testBackupDir)) fs.mkdirSync(testBackupDir, { recursive: true });

const DEFAULT_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/apexcore_ops_test';

const app = require('../app');
const { connectDatabase, disconnectDatabase } = require('../config/database');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Team = require('../models/Team');
const Project = require('../models/Project');
const ProjectMembership = require('../models/ProjectMembership');
const TestModel = require('../models/Test');
const Result = require('../models/Result');
const Policy = require('../models/Policy');
const PolicyAcknowledgement = require('../models/PolicyAcknowledgement');
const RequestModel = require('../models/Request');
const Feedback = require('../models/Feedback');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const Backup = require('../models/Backup');
const { hashPassword } = require('../services/passwordService');
const { signAccessToken } = require('../services/tokenService');
const { ROLES, APPROVAL_STATUSES, ACCOUNT_STATUSES, EMPLOYMENT_STATUSES } = require('../utils/constants');

let mongoServer = null;

async function setupTestDB() {
  if (mongoose.connection.readyState === 1) return;

  if (process.env.TEST_MONGODB_URI) {
    await connectDatabase(process.env.TEST_MONGODB_URI);
    await clearAllCollections();
    return;
  }

  // When MONGOMS_SYSTEM_BINARY is provided without an explicit TEST_MONGODB_URI,
  // boot the ephemeral real mongod directly without waiting for a missing local daemon.
  if (process.env.MONGOMS_SYSTEM_BINARY) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create({ instance: { dbName: 'apexcore_ops_test' } });
    await connectDatabase(mongoServer.getUri());
    await clearAllCollections();
    return;
  }

  // Try local MongoDB first; fall back cleanly to ephemeral real mongod via mongodb-memory-server
  try {
    await connectDatabase(DEFAULT_URI);
  } catch {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create({ instance: { dbName: 'apexcore_ops_test' } });
    await connectDatabase(mongoServer.getUri());
  }
  await clearAllCollections();
}

async function clearAllCollections() {
  // Raw collection cleanup in isolated test DB only (AuditLog Mongoose hooks correctly block deleteMany!)
  const db = mongoose.connection.db;
  const cols = await db.listCollections().toArray();
  for (const col of cols) {
    await db.collection(col.name).deleteMany({});
  }
}

async function teardownTestDB() {
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
  if (fs.existsSync(testBackupDir)) {
    fs.rmSync(testBackupDir, { recursive: true, force: true });
  }
}

async function createTestDepartment(code = 'ENG', name = 'Engineering') {
  return Department.create({ name, code, description: `${name} dept` });
}

async function createTestAccount({
  name,
  email,
  username,
  password = 'Password@123',
  stepUpPassword = null,
  role = ROLES.EMPLOYEE,
  isOwner = false,
  department = null,
  employeeId = null,
  designation = 'Staff Member',
  team = null,
}) {
  const passwordHash = await hashPassword(password);
  const stepUpPasswordHash = stepUpPassword ? await hashPassword(stepUpPassword) : null;

  const user = await User.create({
    name,
    email,
    username,
    passwordHash,
    role,
    isOwner,
    approvalStatus: APPROVAL_STATUSES.APPROVED,
    isApproved: true,
    approvedAt: new Date(),
    isActive: true,
    accountStatus: ACCOUNT_STATUSES.ACTIVE,
    stepUpPasswordHash,
    stepUpSetAt: stepUpPassword ? new Date() : null,
  });

  let employee = null;
  if (department && employeeId) {
    employee = await Employee.create({
      user: user._id,
      employeeId,
      fullName: name,
      email,
      department: department._id,
      designation,
      joiningDate: new Date('2025-01-10'),
      employmentStatus: EMPLOYMENT_STATUSES.ACTIVE,
      primaryTeam: team ? team._id : null,
    });
    if (team) {
      team.members.push(employee._id);
      if (role === ROLES.TEAM_LEADER && !team.teamLeader) {
        team.teamLeader = employee._id;
        team.teamLeaderAssignedAt = new Date();
      }
      await team.save();
    }
  }

  const token = signAccessToken(user);
  return { user, employee, token, password, stepUpPassword };
}

module.exports = {
  app,
  request,
  setupTestDB,
  clearAllCollections,
  teardownTestDB,
  createTestDepartment,
  createTestAccount,
  testBackupDir,
  models: {
    User, Employee, Department, Team, Project, ProjectMembership,
    Test: TestModel, Result, Policy, PolicyAcknowledgement,
    Request: RequestModel, Feedback, Notification, AuditLog, Backup,
  },
};
