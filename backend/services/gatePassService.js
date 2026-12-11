const crypto = require('crypto');
const mongoose = require('mongoose');
const Visitor = require('../models/Visitor');
const Employee = require('../models/Employee');
const GatePass = require('../models/GatePass');
const BlockedVisitor = require('../models/BlockedVisitor');
const PassCounter = require('../models/PassCounter');
const { PURPOSE_MAP, ID_PROOF_TYPES, getHostDetails, getEligibleHosts } = require('../config/purposeMapping');
const { encrypt, decrypt } = require('../utils/idEncryptionUtil');
const { getDayBoundsInKolkata, calculateDuration } = require('../utils/dateTimeUtil');

function isValidPhoneNumber(phoneNumber) {
  return typeof phoneNumber === 'string' && /^[0-9]{10}$/.test(phoneNumber.trim());
}

function getIdProofValidationError(idProofType, idProofNumber) {
  if (!idProofType || !ID_PROOF_TYPES.includes(String(idProofType).trim())) {
    return 'Invalid ID proof type selected.';
  }
  if (!idProofNumber || !String(idProofNumber).trim()) {
    return 'ID proof number is required.';
  }

  const type = String(idProofType).trim();
  const num = String(idProofNumber).trim();
  const upper = num.toUpperCase();

  switch (type) {
    case 'Aadhaar Card':
      return /^[0-9]{12}$/.test(num) ? '' : 'Aadhaar Card must contain exactly 12 digits.';
    case 'PAN Card':
      return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(upper)
        ? ''
        : 'PAN Card format must be ABCDE1234F (5 letters + 4 digits + 1 letter).';
    case 'Passport':
      return /^[A-Z]{1,2}[0-9]{6,7}$/.test(upper)
        ? ''
        : 'Passport number must start with 1-2 letters followed by 6-7 digits (e.g. A1234567).';
    case 'Driving Licence': {
      const normalizedDl = upper.replace(/[\s-]+/g, '');
      return /^[A-Z]{2}[0-9]{2}(?=(?:.*[0-9]){7})[A-Z0-9]{9,12}$/.test(normalizedDl)
        ? ''
        : 'Driving Licence must follow a valid Indian licence format (e.g. KA0120110012345).';
    }
    case 'Voter ID Card':
      return /^[A-Z]{3}[0-9]{7}$/.test(upper)
        ? ''
        : 'Voter ID Card format must be 3 letters followed by 7 digits (e.g. ABC1234567).';
    case 'Other Government-Issued Photo ID': {
      const alnumCount = num.replace(/[^A-Za-z0-9]/g, '').length;
      return /^[A-Za-z0-9][A-Za-z0-9\s\-/]{2,28}[A-Za-z0-9]$/.test(num) && alnumCount >= 4
        ? ''
        : 'Government ID number must be 4-30 valid characters (letters, digits, spaces, - or /).';
    }
    default:
      return 'Invalid ID proof type selected.';
  }
}

function isValidIdProofNumber(idProofType, idProofNumber) {
  return getIdProofValidationError(idProofType, idProofNumber) === '';
}

function generateQrToken(passNumber, entryTime) {
  const raw = `${passNumber}:${entryTime.toISOString()}:${process.hrtime.bigint()}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function mapVisitorDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const decryptedId = obj.idProofNumber
    ? decrypt(obj.idProofNumber)
    : obj.idLastFourDigits
      ? `****${obj.idLastFourDigits}`
      : '-';

  const empDoc = obj.employeeRef && typeof obj.employeeRef === 'object' ? obj.employeeRef : null;

  return {
    visitorId: String(obj._id),
    passNumber: obj.passNumber,
    name: obj.name,
    phoneNumber: obj.phoneNumber,
    idProofType: obj.idProofType,
    idProofNumber: decryptedId,
    purpose: obj.purpose,
    employeeId: obj.employeeId || (empDoc ? empDoc.employeeId : null),
    hostEmployee: (empDoc && empDoc.name) || obj.hostEmployee || '-',
    designation: (empDoc && empDoc.designation) || obj.designation || '',
    department: (empDoc && empDoc.department) || obj.department || '',
    floor: (empDoc && empDoc.floor) || obj.floor || '',
    room: (empDoc && empDoc.room) || obj.room || '',
    entryDateTime: obj.entryDateTime,
    exitDateTime: obj.exitDateTime,
    status: obj.status || 'INSIDE'
  };
}

function mapBlockedDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    blockedId: String(obj._id),
    name: obj.name,
    phoneNumber: obj.phoneNumber,
    idProofType: obj.idProofType || '-',
    idProofNumber: obj.idProofNumber ? decrypt(obj.idProofNumber) : '-',
    purpose: obj.purpose,
    reason: obj.reason,
    originalPassNumber: obj.originalPassNumber,
    blockedDateTime: obj.blockedDateTime
  };
}

async function isBlockedByNameAndPhone(name, phoneNumber) {
  if (!name || !phoneNumber) return false;
  const normName = String(name).trim().toLowerCase();
  const normPhone = String(phoneNumber).trim();
  const candidates = await BlockedVisitor.find({ phoneNumber: normPhone }).lean();
  return candidates.some((b) => (b.name || '').trim().toLowerCase() === normName);
}

async function isBlockedTwoOutOfThree(name, phoneNumber, idProofNumber) {
  const normName = String(name || '').trim().toLowerCase();
  const normPhone = String(phoneNumber || '').trim();
  const normId = String(idProofNumber || '').trim().toLowerCase();

  const allBlocked = await BlockedVisitor.find({}).lean();
  for (const bv of allBlocked) {
    let matches = 0;
    if (bv.name && bv.name.trim().toLowerCase() === normName) {
      matches += 1;
    }
    if (bv.phoneNumber && bv.phoneNumber.trim() === normPhone) {
      matches += 1;
    }
    const bvId = decrypt(bv.idProofNumber || '').trim().toLowerCase();
    if (bvId && bvId === normId) {
      matches += 1;
    }
    if (matches >= 2) {
      return true;
    }
  }
  return false;
}

async function findActiveVisitor(phoneNumber, idProofType, idProofNumber) {
  const normPhone = String(phoneNumber || '').trim();
  const normId = String(idProofNumber || '').trim().toLowerCase();
  const insideVisitors = await Visitor.find({ status: 'INSIDE' }).populate('employeeRef').lean();

  for (const v of insideVisitors) {
    if (v.phoneNumber === normPhone) {
      return mapVisitorDoc(v);
    }
    if (v.idProofType === idProofType) {
      const decId = decrypt(v.idProofNumber || '').trim().toLowerCase();
      if (decId && decId === normId) {
        return mapVisitorDoc(v);
      }
    }
  }
  return null;
}

async function registerVisitor({ name, phoneNumber, idProofType, idProofNumber, purpose }) {
  const cleanName = String(name || '').trim();
  const cleanPhone = String(phoneNumber || '').trim();
  const cleanIdType = String(idProofType || '').trim();
  const cleanIdNumber = String(idProofNumber || '').trim();
  const cleanPurpose = String(purpose || '').trim();

  if (!cleanName) {
    const err = new Error('Visitor full name is required.');
    err.statusCode = 400;
    throw err;
  }
  if (!isValidPhoneNumber(cleanPhone)) {
    const err = new Error('Invalid phone number. Must be exactly 10 digits.');
    err.statusCode = 400;
    throw err;
  }
  if (await isBlockedByNameAndPhone(cleanName, cleanPhone)) {
    const err = new Error('ACCESS DENIED\nThis visitor is in the blocked list. Visitor registration is not allowed.');
    err.statusCode = 403;
    err.accessDenied = true;
    throw err;
  }
  if (!cleanIdType) {
    const err = new Error('ID proof type is required.');
    err.statusCode = 400;
    throw err;
  }
  if (!ID_PROOF_TYPES.includes(cleanIdType)) {
    const err = new Error('Invalid ID proof type selected.');
    err.statusCode = 400;
    throw err;
  }
  const idValidationError = getIdProofValidationError(cleanIdType, cleanIdNumber);
  if (idValidationError) {
    const err = new Error(idValidationError);
    err.statusCode = 400;
    throw err;
  }
  if (await isBlockedTwoOutOfThree(cleanName, cleanPhone, cleanIdNumber)) {
    const err = new Error('ACCESS DENIED\nThis visitor is in the blocked list. Visitor registration is not allowed.');
    err.statusCode = 403;
    err.accessDenied = true;
    throw err;
  }

  // Host assignment (preserves round-robin alternation for Project / Work Discussion)
  const host = getHostDetails(cleanPurpose);
  if (!host) {
    const err = new Error('Invalid purpose of visit.');
    err.statusCode = 400;
    throw err;
  }

  // Check duplicate active entry BEFORE consuming a pass number
  const existingActive = await findActiveVisitor(cleanPhone, cleanIdType, cleanIdNumber);
  if (existingActive) {
    const err = new Error(`Visitor already has an active entry (Pass No: ${existingActive.passNumber}).`);
    err.statusCode = 400;
    throw err;
  }

  // Lookup Employee document in MongoDB to establish relational reference
  const empDoc = await Employee.findOne({ employeeId: host.employeeId });

  // Atomic increment of per-purpose counter
  const counter = await PassCounter.findOneAndUpdate(
    { purpose: cleanPurpose },
    { $inc: { lastNumber: 1 } },
    { new: true }
  );
  if (!counter) {
    const err = new Error(`Pass counter not found for purpose: ${cleanPurpose}`);
    err.statusCode = 500;
    throw err;
  }

  const passNumber = `PASS-${counter.prefix}${String(counter.lastNumber).padStart(3, '0')}`;
  const entryTime = new Date();
  const qrToken = generateQrToken(passNumber, entryTime);
  const lastFour = cleanIdNumber.length > 4 ? cleanIdNumber.slice(-4) : cleanIdNumber;
  const encryptedId = encrypt(cleanIdNumber);

  try {
    const visitorDoc = await Visitor.create({
      passNumber,
      name: cleanName,
      phoneNumber: cleanPhone,
      idProofType: cleanIdType,
      idProofNumber: encryptedId,
      idLastFourDigits: lastFour,
      purpose: cleanPurpose,
      employeeRef: empDoc ? empDoc._id : null,
      employeeId: empDoc ? empDoc.employeeId : host.employeeId,
      hostEmployee: empDoc ? empDoc.name : host.name,
      designation: empDoc ? empDoc.designation : host.designation,
      department: empDoc ? empDoc.department : host.department,
      floor: empDoc ? empDoc.floor : host.floor,
      room: empDoc ? empDoc.room : host.room,
      entryDateTime: entryTime,
      exitDateTime: null,
      status: 'INSIDE',
      qrToken
    });

    const validUntil = new Date(entryTime.getTime() + 8 * 60 * 60 * 1000);
    await GatePass.create({
      passNumber,
      visitor: visitorDoc._id,
      qrToken,
      issuedAt: entryTime,
      validFrom: entryTime,
      validUntil,
      status: 'INSIDE'
    });

    const saved = await Visitor.findById(visitorDoc._id).populate('employeeRef');
    return mapVisitorDoc(saved);
  } catch (err) {
    // Roll back pass counter increment if persistence failed
    await PassCounter.updateOne({ purpose: cleanPurpose }, { $inc: { lastNumber: -1 } });
    throw err;
  }
}

async function getTodayVisitors(dateStr) {
  const { start, end } = getDayBoundsInKolkata(dateStr);
  const docs = await Visitor.find({
    entryDateTime: { $gte: start, $lte: end },
    status: { $in: ['INSIDE', 'EXITED'] }
  })
    .populate('employeeRef')
    .sort({ entryDateTime: -1, createdAt: -1 });
  return docs.map(mapVisitorDoc);
}

async function getAllVisitors(search = '') {
  const query = {};
  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { phoneNumber: regex }, { passNumber: regex }, { purpose: regex }, { hostEmployee: regex }];
  }
  const docs = await Visitor.find(query).populate('employeeRef').sort({ entryDateTime: -1, createdAt: -1 });
  return docs.map(mapVisitorDoc);
}

async function getVisitorsByStatus(status) {
  const docs = await Visitor.find({ status }).populate('employeeRef').sort({ entryDateTime: -1, createdAt: -1 });
  return docs.map(mapVisitorDoc);
}

async function getVisitorByPassNumber(passNumber) {
  if (!passNumber) return null;
  const doc = await Visitor.findOne({ passNumber: String(passNumber).trim() }).populate('employeeRef');
  return mapVisitorDoc(doc);
}

async function recordVisitorExit(passNumber) {
  const cleanPass = String(passNumber || '').trim();
  if (!cleanPass) {
    const err = new Error('Pass number is required.');
    err.statusCode = 400;
    throw err;
  }

  const existing = await Visitor.findOne({ passNumber: cleanPass });
  if (!existing) {
    const err = new Error('Pass number not found.');
    err.statusCode = 400;
    throw err;
  }
  if (existing.status === 'EXITED') {
    const err = new Error('Visitor has already exited.');
    err.statusCode = 400;
    throw err;
  }

  const exitTime = new Date();
  const updated = await Visitor.findOneAndUpdate(
    { passNumber: cleanPass, status: 'INSIDE' },
    { $set: { exitDateTime: exitTime, status: 'EXITED' } },
    { new: true }
  ).populate('employeeRef');

  if (!updated) {
    const err = new Error('Failed to record exit. Pass number may not be active.');
    err.statusCode = 400;
    throw err;
  }

  await GatePass.updateOne({ passNumber: cleanPass }, { $set: { status: 'EXITED' } });

  const visitorDto = mapVisitorDoc(updated);
  return {
    visitor: visitorDto,
    duration: calculateDuration(visitorDto.entryDateTime, visitorDto.exitDateTime)
  };
}

async function getAllBlockedVisitors() {
  const docs = await BlockedVisitor.find({}).sort({ blockedDateTime: -1, createdAt: -1 });
  return docs.map(mapBlockedDoc);
}

async function getTodayExitedUnblockedVisitors() {
  const todayVisitors = await getTodayVisitors();
  const blockedList = await getAllBlockedVisitors();

  const blockedPasses = new Set(
    blockedList.map((b) => (b.originalPassNumber || '').trim()).filter(Boolean)
  );

  const seenPasses = new Set();
  const result = [];

  for (const v of todayVisitors) {
    if ((v.status || '').toUpperCase() !== 'EXITED') continue;
    if (blockedPasses.has(v.passNumber)) continue;
    if (await isBlockedTwoOutOfThree(v.name, v.phoneNumber, v.idProofNumber)) continue;
    if (!seenPasses.has(v.passNumber)) {
      seenPasses.add(v.passNumber);
      result.push(v);
    }
  }
  return result;
}

async function addBlockedVisitor(passNumber, reason) {
  const cleanPass = String(passNumber || '').trim();
  const cleanReason = String(reason || '').trim();
  if (!cleanPass) {
    const err = new Error('Pass number is required.');
    err.statusCode = 400;
    throw err;
  }
  if (!cleanReason) {
    const err = new Error('Reason for blocking is mandatory.');
    err.statusCode = 400;
    throw err;
  }

  const visitor = await getVisitorByPassNumber(cleanPass);
  if (!visitor) {
    const err = new Error('Visitor pass number not found.');
    err.statusCode = 400;
    throw err;
  }
  if (visitor.status !== 'EXITED') {
    const err = new Error('Cannot block a visitor who is still inside.');
    err.statusCode = 400;
    throw err;
  }

  const alreadyBlockedByPass = await BlockedVisitor.findOne({ originalPassNumber: visitor.passNumber });
  if (alreadyBlockedByPass || (await isBlockedTwoOutOfThree(visitor.name, visitor.phoneNumber, visitor.idProofNumber))) {
    const err = new Error('Visitor is already in the blocked list.');
    err.statusCode = 400;
    throw err;
  }

  const doc = await BlockedVisitor.create({
    name: visitor.name,
    phoneNumber: visitor.phoneNumber,
    idProofType: visitor.idProofType,
    idProofNumber: encrypt(visitor.idProofNumber),
    purpose: visitor.purpose,
    reason: cleanReason,
    originalPassNumber: visitor.passNumber,
    blockedDateTime: new Date()
  });

  return mapBlockedDoc(doc);
}

async function removeBlockedVisitor(blockedId) {
  const cleanId = String(blockedId || '').trim();
  if (!/^[a-fA-F0-9]{24}$/.test(cleanId) || !mongoose.Types.ObjectId.isValid(cleanId)) {
    const err = new Error('Invalid blocked visitor record ID.');
    err.statusCode = 400;
    throw err;
  }
  const deleted = await BlockedVisitor.findByIdAndDelete(cleanId);
  return Boolean(deleted);
}

async function getDailyReport(dateStr) {
  const visitors = await getTodayVisitors(dateStr);
  return visitors.map((v) => {
    const dur = calculateDuration(v.entryDateTime, v.exitDateTime);
    return {
      passNumber: v.passNumber,
      name: v.name,
      phoneNumber: v.phoneNumber,
      idProofType: v.idProofType,
      idProofNumber: v.idProofNumber,
      purpose: v.purpose,
      hostEmployee: v.hostEmployee,
      floorNumber: v.floor,
      floor: v.floor,
      roomNumber: v.room,
      room: v.room,
      entryTime: v.entryDateTime ? new Date(v.entryDateTime).toISOString() : '',
      entryDateTime: v.entryDateTime ? new Date(v.entryDateTime).toISOString() : '',
      exitTime: v.exitDateTime ? new Date(v.exitDateTime).toISOString() : 'Still Inside',
      exitDateTime: v.exitDateTime ? new Date(v.exitDateTime).toISOString() : 'Still Inside',
      status: v.status,
      duration: dur,
      visitDuration: dur
    };
  });
}

async function getAllEmployees() {
  const docs = await Employee.find({ active: true }).sort({ employeeId: 1 });
  return docs.map((e) => ({
    id: String(e._id),
    employeeId: e.employeeId,
    name: e.name,
    designation: e.designation,
    department: e.department,
    floor: e.floor,
    room: e.room
  }));
}

async function createEmployee({ name, designation, department, floor, room }) {
  if (!name || !designation || !department || !floor || !room) {
    const err = new Error('All employee fields (name, designation, department, floor, room) are required.');
    err.statusCode = 400;
    throw err;
  }
  const highest = await Employee.findOne({}).sort({ employeeId: -1 });
  const nextEmployeeId = highest ? highest.employeeId + 1 : 1;
  const doc = await Employee.create({
    employeeId: nextEmployeeId,
    name: String(name).trim(),
    designation: String(designation).trim(),
    department: String(department).trim(),
    floor: String(floor).trim(),
    room: String(room).trim(),
    active: true
  });
  return {
    id: String(doc._id),
    employeeId: doc.employeeId,
    name: doc.name,
    designation: doc.designation,
    department: doc.department,
    floor: doc.floor,
    room: doc.room
  };
}

async function updateEmployee(employeeId, updates) {
  const rawId = String(employeeId ?? '').trim();
  if (!/^\d+$/.test(rawId) || Number(rawId) <= 0) {
    const err = new Error('Invalid employee ID. Must be a positive numeric ID.');
    err.statusCode = 400;
    throw err;
  }

  const numId = Number(rawId);
  const payload = updates && typeof updates === 'object' && !Array.isArray(updates) ? updates : {};
  const allowed = {};
  for (const field of ['name', 'designation', 'department', 'floor', 'room']) {
    if (payload[field] !== undefined) {
      const cleaned = typeof payload[field] === 'string' ? payload[field].trim() : '';
      if (!cleaned) {
        const err = new Error(`Employee ${field} cannot be empty.`);
        err.statusCode = 400;
        throw err;
      }
      allowed[field] = cleaned;
    }
  }

  if (Object.keys(allowed).length === 0) {
    const err = new Error('At least one valid employee field (name, designation, department, floor, room) is required.');
    err.statusCode = 400;
    throw err;
  }

  const doc = await Employee.findOneAndUpdate(
    { employeeId: numId },
    { $set: allowed },
    { new: true }
  );
  if (!doc) return null;
  return {
    id: String(doc._id),
    employeeId: doc.employeeId,
    name: doc.name,
    designation: doc.designation,
    department: doc.department,
    floor: doc.floor,
    room: doc.room
  };
}

async function getPurposeMappingsFromDb() {
  const empDocs = await Employee.find({ active: true }).lean();
  const empById = new Map(empDocs.map((e) => [e.employeeId, e]));

  const preview = {};
  for (const [purpose, hosts] of PURPOSE_MAP.entries()) {
    const resolved = hosts.map((h) => {
      const dbEmp = empById.get(h.employeeId);
      return dbEmp
        ? {
            employeeId: dbEmp.employeeId,
            name: dbEmp.name,
            designation: dbEmp.designation,
            department: dbEmp.department,
            floor: dbEmp.floor,
            room: dbEmp.room,
            prefix: h.prefix
          }
        : h;
    });

    const primary = resolved[0];
    preview[purpose] = {
      name: resolved.length > 1 ? resolved.map((h) => h.name).join(' / ') : primary.name,
      desig: resolved.length > 1 ? resolved.map((h) => h.designation).join(' / ') : primary.designation,
      dept: resolved.length > 1 ? resolved.map((h) => h.department).join(' / ') : primary.department,
      loc:
        resolved.length > 1
          ? resolved.map((h) => `${h.floor}, Room ${h.room}`).join(' / ')
          : `${primary.floor}, Room ${primary.room}`,
      prefix: primary.prefix
    };
  }
  return preview;
}

module.exports = {
  isValidPhoneNumber,
  isValidIdProofNumber,
  isBlockedByNameAndPhone,
  isBlockedTwoOutOfThree,
  findActiveVisitor,
  registerVisitor,
  getTodayVisitors,
  getAllVisitors,
  getVisitorsByStatus,
  getVisitorByPassNumber,
  recordVisitorExit,
  getAllBlockedVisitors,
  getTodayExitedUnblockedVisitors,
  addBlockedVisitor,
  removeBlockedVisitor,
  getDailyReport,
  getAllEmployees,
  createEmployee,
  updateEmployee,
  getPurposeMappingsFromDb,
  getEligibleHosts
};
