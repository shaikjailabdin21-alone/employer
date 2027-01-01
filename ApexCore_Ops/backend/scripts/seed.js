const { connectDatabase, disconnectDatabase } = require('../config/database');
const User = require('../models/User');
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const { hashPassword } = require('../services/passwordService');
const { logAudit } = require('../services/auditService');
const { generateTemporaryPassword } = require('../utils/generateToken');
const { ROLES, APPROVAL_STATUSES, ACCOUNT_STATUSES, EMPLOYMENT_STATUSES } = require('../utils/constants');

/**
 * Bootstraps ONLY the initial Owner / Super Admin account and a base department
 * if no Owner account exists yet. Uses env vars when supplied; otherwise generates
 * random one-time credentials and prints them ONCE to the terminal.
 * No fake sample operational metrics are seeded!
 */
async function seedOwner() {
  await connectDatabase();

  const existingOwner = await User.findOne({ isOwner: true });
  if (existingOwner) {
    console.log(`[Seed] Owner account already exists (${existingOwner.email}). No changes made.`);
    await disconnectDatabase();
    return;
  }

  const email = (process.env.SEED_OWNER_EMAIL || 'owner@fullnesslabs.local').trim().toLowerCase();
  const username = (process.env.SEED_OWNER_USERNAME || 'owner').trim().toLowerCase();
  const name = (process.env.SEED_OWNER_NAME || 'System Owner').trim();

  const generatedLogin = !process.env.SEED_OWNER_PASSWORD;
  const generatedStepUp = !process.env.SEED_OWNER_STEPUP_PASSWORD;
  const loginPassword = process.env.SEED_OWNER_PASSWORD || generateTemporaryPassword(14);
  const stepUpPassword = process.env.SEED_OWNER_STEPUP_PASSWORD || generateTemporaryPassword(16);

  const [passwordHash, stepUpPasswordHash] = await Promise.all([
    hashPassword(loginPassword),
    hashPassword(stepUpPassword),
  ]);

  let dept = await Department.findOne({ code: 'EXEC' });
  if (!dept) {
    dept = await Department.create({
      name: 'Executive Operations',
      code: 'EXEC',
      description: 'Core leadership and company operations governance.',
    });
  }

  const owner = await User.create({
    name,
    email,
    username,
    passwordHash,
    role: ROLES.ADMIN,
    isOwner: true,
    approvalStatus: APPROVAL_STATUSES.APPROVED,
    isApproved: true,
    approvedAt: new Date(),
    isActive: true,
    accountStatus: ACCOUNT_STATUSES.ACTIVE,
    mustChangePassword: generatedLogin,
    isTempPassword: generatedLogin,
    stepUpPasswordHash,
    stepUpSetAt: new Date(),
  });

  await Employee.create({
    user: owner._id,
    employeeId: 'FL-0001',
    fullName: name,
    email,
    department: dept._id,
    designation: 'Platform Owner & Administrator',
    joiningDate: new Date(),
    employmentStatus: EMPLOYMENT_STATUSES.ACTIVE,
    createdBy: owner._id,
  });

  await logAudit({
    actor: owner,
    action: 'OWNER_BOOTSTRAPPED',
    resourceType: 'User',
    resourceId: String(owner._id),
    description: `Initial Owner account (${email}) bootstrapped with Step-up Security.`,
  });

  console.log('====================================================');
  console.log('  FULLNESS LABS – ApexCore Ops Owner Bootstrapped');
  console.log(`  Email            : ${email}`);
  console.log(`  Username         : ${username}`);
  if (generatedLogin) {
    console.log(`  Login Password   : ${loginPassword}  (SAVE NOW - must change at first login)`);
  }
  if (generatedStepUp) {
    console.log(`  Step-up Password : ${stepUpPassword}  (SAVE NOW - separate admin secret)`);
  }
  console.log('====================================================');

  await disconnectDatabase();
}

seedOwner().catch(async (err) => {
  console.error('[Seed] Error:', err);
  await disconnectDatabase();
  process.exit(1);
});
