const { connectDatabase, disconnectDatabase } = require('../config/database');
const User = require('../models/User');
const Employee = require('../models/Employee');
const { mapDesignationToRole } = require('../utils/permissions');
const { ROLES } = require('../utils/constants');

/**
 * Safely maps existing Employee.designation values to system roles for non-admin,
 * non-owner employee records. Never downgrades admin/owner accounts and leaves
 * ambiguous designations as 'employee'. Run with --apply to write changes.
 */
async function syncRoles() {
  const apply = process.argv.includes('--apply');
  await connectDatabase();

  const employees = await Employee.find({}).select('user employeeId fullName designation').lean();
  let updated = 0;
  let skipped = 0;

  for (const emp of employees) {
    const user = await User.findById(emp.user);
    if (!user || user.isOwner || user.role === ROLES.ADMIN) {
      skipped += 1;
      continue;
    }
    const targetRole = mapDesignationToRole(emp.designation);
    if (user.role === targetRole) {
      skipped += 1;
      continue;
    }
    console.log(
      `${apply ? '[UPDATED]' : '[DRY-RUN]'} ${emp.employeeId} (${emp.designation}): ${user.role} -> ${targetRole}`
    );
    if (apply) {
      user.role = targetRole;
      await user.save();
    }
    updated += 1;
  }

  console.log(`Role sync complete (${apply ? 'applied' : 'dry-run'}): ${updated} changed, ${skipped} unchanged/protected.`);
  await disconnectDatabase();
}

syncRoles().catch((err) => {
  console.error('[SyncRoles] Error:', err.message);
  process.exit(1);
});
