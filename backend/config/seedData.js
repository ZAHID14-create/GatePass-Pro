const bcrypt = require('bcryptjs');
const Employee = require('../models/Employee');
const PassCounter = require('../models/PassCounter');
const Admin = require('../models/Admin');
const { PURPOSE_MAP, SEED_EMPLOYEES } = require('./purposeMapping');

async function seedInitialAdmin() {
  const existingCount = await Admin.countDocuments();
  if (existingCount > 0) {
    return;
  }

  const adminUserId = process.env.ADMIN_USER_ID;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminUserId || !adminUserId.trim() || !adminPassword || !adminPassword.trim()) {
    console.error('\n================================================================================');
    console.error('APPLICATION STARTUP ERROR: Missing Initial Administrator Credentials');
    console.error('--------------------------------------------------------------------------------');
    console.error('No administrator account exists in MongoDB yet.');
    console.error('Set ADMIN_USER_ID and ADMIN_PASSWORD in your environment or .env file');
    console.error('so the initial administrator account can be created securely.');
    console.error('================================================================================\n');
    throw new Error("Startup aborted: Missing 'ADMIN_USER_ID' or 'ADMIN_PASSWORD' for initial admin seed.");
  }

  const passwordHash = await bcrypt.hash(adminPassword.trim(), 12);
  await Admin.create({
    userId: adminUserId.trim(),
    passwordHash,
    name: 'Security Administrator',
    role: 'ADMIN',
    active: true
  });
  console.log(`[Auth] Initial administrator account created for userId: ${adminUserId.trim()}`);
}

async function seedInitialData() {
  // Seed initial administrator account idempotently
  await seedInitialAdmin();

  // Seed the 10 predefined corporate host employees idempotently
  for (const emp of SEED_EMPLOYEES) {
    await Employee.updateOne(
      { employeeId: emp.employeeId },
      { $setOnInsert: emp },
      { upsert: true }
    );
  }

  // Seed the 11 purpose pass counters idempotently (never resets existing lastNumber)
  for (const [purpose, hosts] of PURPOSE_MAP.entries()) {
    const prefix = hosts[0].prefix;
    await PassCounter.updateOne(
      { purpose },
      { $setOnInsert: { purpose, prefix, lastNumber: 0 } },
      { upsert: true }
    );
  }
}

module.exports = { seedInitialData, seedInitialAdmin };
