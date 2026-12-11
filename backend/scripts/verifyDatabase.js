const path = require('path');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env'), override: false });

const { connectDatabase, sanitizeConnectionMessage } = require('../config/db');
const Admin = require('../models/Admin');
const Employee = require('../models/Employee');
const PassCounter = require('../models/PassCounter');
const Visitor = require('../models/Visitor');
const GatePass = require('../models/GatePass');
const BlockedVisitor = require('../models/BlockedVisitor');
const RevokedToken = require('../models/RevokedToken');

const MODELS = [
  { name: 'Admin', model: Admin },
  { name: 'Employee', model: Employee },
  { name: 'PassCounter', model: PassCounter },
  { name: 'Visitor', model: Visitor },
  { name: 'GatePass', model: GatePass },
  { name: 'BlockedVisitor', model: BlockedVisitor },
  { name: 'RevokedToken', model: RevokedToken }
];

async function verifyDatabase() {
  await connectDatabase();

  const db = mongoose.connection.db;
  const pingResult = await db.command({ ping: 1 });
  console.log(`[Verify] Ping status: ${pingResult && pingResult.ok === 1 ? 'OK' : 'FAILED'}`);
  console.log(`[Verify] Target database: ${mongoose.connection.name}`);

  const existingCollections = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name)
  );

  console.log('[Verify] Read-only model & collection summary:');
  for (const { name, model } of MODELS) {
    const colName = model.collection.collectionName;
    const exists = existingCollections.has(colName);
    const count = await model.countDocuments();
    let indexNames = [];
    if (exists) {
      const indexes = await db.collection(colName).indexes();
      indexNames = indexes.map((idx) => idx.name);
    }
    console.log(
      `  - ${name} (${colName}): exists=${exists}, count=${count}, indexes=[${indexNames.join(', ')}]`
    );
  }

  // Read-only referential integrity check for existing Visitor -> Employee and GatePass -> Visitor links
  const visitorCount = await Visitor.countDocuments();
  if (visitorCount > 0) {
    const visitorsWithMissingEmp = await Visitor.aggregate([
      { $match: { employeeRef: { $ne: null } } },
      {
        $lookup: {
          from: Employee.collection.collectionName,
          localField: 'employeeRef',
          foreignField: '_id',
          as: 'emp'
        }
      },
      { $match: { emp: { $size: 0 } } },
      { $count: 'brokenRefs' }
    ]);
    const brokenEmpCount = visitorsWithMissingEmp[0] ? visitorsWithMissingEmp[0].brokenRefs : 0;
    console.log(`[Verify] Visitor -> Employee broken references: ${brokenEmpCount}`);
  }

  const gatePassCount = await GatePass.countDocuments();
  if (gatePassCount > 0) {
    const gatePassesWithMissingVisitor = await GatePass.aggregate([
      {
        $lookup: {
          from: Visitor.collection.collectionName,
          localField: 'visitor',
          foreignField: '_id',
          as: 'vis'
        }
      },
      { $match: { vis: { $size: 0 } } },
      { $count: 'brokenRefs' }
    ]);
    const brokenVisitorCount = gatePassesWithMissingVisitor[0]
      ? gatePassesWithMissingVisitor[0].brokenRefs
      : 0;
    console.log(`[Verify] GatePass -> Visitor broken references: ${brokenVisitorCount}`);
  }

  await mongoose.disconnect();
  console.log('[Verify] Read-only database verification completed cleanly.');
}

verifyDatabase().catch(async (err) => {
  const safeMessage = sanitizeConnectionMessage(err && err.message);
  console.error(`[Verify Failed] ${safeMessage}`);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
  process.exit(1);
});
