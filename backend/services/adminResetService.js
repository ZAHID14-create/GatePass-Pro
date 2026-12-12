const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Visitor = require('../models/Visitor');
const GatePass = require('../models/GatePass');
const BlockedVisitor = require('../models/BlockedVisitor');
const PassCounter = require('../models/PassCounter');
const Employee = require('../models/Employee');
const Admin = require('../models/Admin');
const { resetRoundRobinCounters } = require('../config/purposeMapping');
const { seedInitialData } = require('../config/seedData');
const { isDemoResetAllowed } = require('../config/demoConfig');

async function createPreResetBackup() {
  const backupDir = path.join(__dirname, '..', 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '_',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0')
  ].join('');

  const filename = `gatepass_mongodb_backup_reset_${stamp}.json`;
  const backupPath = path.join(backupDir, filename);

  const snapshot = {
    createdAt: now.toISOString(),
    database: mongoose.connection.name,
    collections: {
      employees: await Employee.find({}).lean(),
      passcounters: await PassCounter.find({}).lean(),
      visitors: await Visitor.find({}).lean(),
      gatepasses: await GatePass.find({}).lean(),
      blockedvisitors: await BlockedVisitor.find({}).lean()
    }
  };

  fs.writeFileSync(backupPath, JSON.stringify(snapshot, null, 2), 'utf8');
  return { filename, backupPath };
}

let resetInProgress = false;

async function executeDemonstrationReset() {
  if (resetInProgress) {
    const err = new Error('A system reset is already in progress. Please wait.');
    err.statusCode = 409;
    throw err;
  }

  if (mongoose.connection.readyState !== 1 || !mongoose.connection.name) {
    const err = new Error('Database connection is not active. Demonstration reset aborted.');
    err.statusCode = 503;
    throw err;
  }

  const currentDbName = mongoose.connection.name;
  const resetGuard = isDemoResetAllowed(currentDbName);
  if (!resetGuard.allowed) {
    const err = new Error(resetGuard.reason);
    err.statusCode = 403;
    throw err;
  }

  resetInProgress = true;
  try {
    const backup = await createPreResetBackup();

    await Visitor.deleteMany({});
    await GatePass.deleteMany({});
    await BlockedVisitor.deleteMany({});

    const counterRes = await PassCounter.updateMany({}, { $set: { lastNumber: 0 } });
    if ((await Admin.countDocuments()) > 0) {
      await seedInitialData();
    }
    resetRoundRobinCounters();

    return {
      success: true,
      message: 'System reset completed successfully.',
      database: currentDbName,
      backupFile: backup.filename,
      clearedCollections: ['visitors', 'gatepasses', 'blockedvisitors'],
      preservedCollections: ['admins', 'employees', 'passcounters'],
      countersReset: counterRes.matchedCount ?? counterRes.modifiedCount ?? 11
    };
  } finally {
    resetInProgress = false;
  }
}

module.exports = {
  createPreResetBackup,
  executeDemonstrationReset
};
