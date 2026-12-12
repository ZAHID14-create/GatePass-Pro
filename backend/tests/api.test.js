const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const mongoose = require('mongoose');

// Configure isolated test environment before importing app modules
const testAdminUser = 'test_admin';
const testAdminPassword = 'TestAdmin!Pass#2026';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/gatepass_test_db';
process.env.GATEPASS_ID_KEY = crypto.randomBytes(32).toString('hex');
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';
process.env.ADMIN_USER_ID = testAdminUser;
process.env.ADMIN_PASSWORD = testAdminPassword;
process.env.CORS_ORIGIN = 'http://localhost:5173, https://gatepass-demo.vercel.app';
process.env.PORT = '5099';
process.env.RESET_RATE_LIMIT_MAX = '30';
process.env.DEMO_MODE = 'false';
process.env.ALLOW_DEMO_RESET = 'false';
process.env.PROTECT_PRODUCTION_DATA = 'false';
process.env.DEMO_DATASET_DB = '';

const { startServer } = require('../server');
const Admin = require('../models/Admin');
const Visitor = require('../models/Visitor');
const Employee = require('../models/Employee');
const GatePass = require('../models/GatePass');
const BlockedVisitor = require('../models/BlockedVisitor');
const PassCounter = require('../models/PassCounter');
const RevokedToken = require('../models/RevokedToken');
const { resetRoundRobinCounters } = require('../config/purposeMapping');
const { isProtectedDatabaseName, isDemoResetAllowed } = require('../config/demoConfig');
const adminResetService = require('../services/adminResetService');
const { clearRevokedTokens } = require('../utils/jwtUtil');
const { encrypt, decrypt } = require('../utils/idEncryptionUtil');

function requestJson(port, method, reqPath, body = null, token = '', extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = { ...extraHeaders };
    if (data) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(data);
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks);
          const contentType = res.headers['content-type'] || '';
          if (contentType.includes('application/pdf')) {
            return resolve({ status: res.statusCode, buffer: raw, headers: res.headers });
          }
          try {
            return resolve({ status: res.statusCode, body: JSON.parse(raw.toString('utf8')), headers: res.headers });
          } catch {
            return resolve({ status: res.statusCode, raw: raw.toString('utf8'), headers: res.headers });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  let server;
  const port = 5099;
  try {
    server = await startServer();

    // Clean test DB collections & re-seed cleanly
    await Visitor.deleteMany({});
    await GatePass.deleteMany({});
    await BlockedVisitor.deleteMany({});
    await Employee.deleteMany({});
    await PassCounter.deleteMany({});
    await Admin.deleteMany({});
    await clearRevokedTokens();

    const { seedInitialData } = require('../config/seedData');
    await seedInitialData();
    resetRoundRobinCounters();

    // 0. Health check is public + Helmet security headers present; protected routes reject 401
    const health = await requestJson(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.database, 'connected');
    assert.strictEqual(health.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(health.headers['x-frame-options'], 'SAMEORIGIN');
    assert.strictEqual(health.headers['x-powered-by'], undefined);

    for (const protectedPath of ['/api/dashboard/stats', '/api/purposes', '/api/visitors/inside', '/api/employees', '/api/reports/daily']) {
      const unauth = await requestJson(port, 'GET', protectedPath);
      assert.strictEqual(unauth.status, 401, `Expected 401 on unauthenticated GET ${protectedPath}`);
    }
    const unauthReset = await requestJson(port, 'POST', '/api/admin/reset-demonstration-data', {
      userId: testAdminUser,
      password: testAdminPassword,
      confirmed: true
    });
    assert.strictEqual(unauthReset.status, 401, 'Unauthenticated reset must be rejected with 401');

    // 0a. When DEMO_MODE is not enabled, /api/auth/mode reports false and /api/auth/demo-session rejects 403
    delete process.env.DEMO_MODE;
    delete process.env.ALLOW_DEMO_RESET;
    delete process.env.DEMO_DATASET_DB;
    delete process.env.PROTECT_PRODUCTION_DATA;
    delete process.env.DEMO_ACCESS_KEY;

    const modeDisabled = await requestJson(port, 'GET', '/api/auth/mode');
    assert.strictEqual(modeDisabled.status, 200);
    assert.strictEqual(modeDisabled.body.demoMode, false);

    const demoBlocked = await requestJson(port, 'POST', '/api/auth/demo-session', {});
    assert.strictEqual(demoBlocked.status, 403, 'Demo session must be rejected when DEMO_MODE is disabled');

    // 0b. Verify password stored as bcrypt hash in MongoDB (never plaintext)
    const rawAdmin = await Admin.findOne({ userId: testAdminUser }).select('+passwordHash').lean();
    assert(rawAdmin, 'Initial administrator must be seeded in MongoDB');
    assert.notStrictEqual(rawAdmin.passwordHash, testAdminPassword);
    assert(rawAdmin.passwordHash.startsWith('$2'), 'Admin password must be bcrypt hashed');

    // 0c. Invalid credentials must fail login
    const badLogin = await requestJson(port, 'POST', '/api/auth/login', {
      userId: testAdminUser,
      password: 'WrongPassword123'
    });
    assert.strictEqual(badLogin.status, 401);
    assert.strictEqual(badLogin.body.success, false);

    // 0d. Valid login succeeds and returns JWT
    const goodLogin = await requestJson(port, 'POST', '/api/auth/login', {
      userId: testAdminUser,
      password: testAdminPassword
    });
    assert.strictEqual(goodLogin.status, 200);
    assert.strictEqual(goodLogin.body.success, true);
    assert(goodLogin.body.token, 'JWT token must be returned on login');
    assert.strictEqual(goodLogin.body.admin.userId, testAdminUser);
    assert.strictEqual(goodLogin.body.admin.passwordHash, undefined);
    const token = goodLogin.body.token;

    // 0e. Verify session endpoint /api/auth/me
    const meRes = await requestJson(port, 'GET', '/api/auth/me', null, token);
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.body.admin.userId, testAdminUser);

    // 1. Purposes, Employees & Mappings with valid JWT
    const purposes = await requestJson(port, 'GET', '/api/purposes', null, token);
    assert.strictEqual(purposes.status, 200);
    assert.strictEqual(purposes.body.length, 11);

    const employees = await requestJson(port, 'GET', '/api/employees', null, token);
    assert.strictEqual(employees.status, 200);
    assert.strictEqual(employees.body.length, 10);

    const mappings = await requestJson(port, 'GET', '/api/purposes/mappings', null, token);
    assert.strictEqual(mappings.status, 200);
    assert.strictEqual(mappings.body['Document Submission / Collection'].name, 'B K Bhojraj');
    assert.strictEqual(mappings.body['Document Submission / Collection'].desig, 'Administrative Executive');
    assert.strictEqual(mappings.body['Delivery / Pickup'].name, 'Mohammed Ali Farooq');
    assert.strictEqual(mappings.body['Delivery / Pickup'].desig, 'Store Manager');
    assert.strictEqual(mappings.body['Other'].name, 'B K Bhojraj');
    assert.strictEqual(mappings.body['Project / Work Discussion'].name, 'Hemanth M / Joshua Jebaasir A');

    // 2. Validation failures (phone, all ID proof types, status, dates, objectId, employeeId)
    const badPhone = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Invalid Phone',
        phoneNumber: '12345',
        idProofType: 'Aadhaar Card',
        idProofNumber: '123456789012',
        purpose: 'Official Meeting'
      },
      token
    );
    assert.strictEqual(badPhone.status, 400);

    const invalidIdCases = [
      { idProofType: 'Fake Document', idProofNumber: 'ABC12345', label: 'unknown ID type' },
      { idProofType: 'Aadhaar Card', idProofNumber: '12345', label: 'invalid Aadhaar' },
      { idProofType: 'PAN Card', idProofNumber: 'INVALID123', label: 'invalid PAN' },
      { idProofType: 'Passport', idProofNumber: '12', label: 'invalid Passport (short)' },
      { idProofType: 'Passport', idProofNumber: '12345678', label: 'invalid Passport (digits only)' },
      { idProofType: 'Driving Licence', idProofNumber: '12', label: 'invalid Driving Licence' },
      { idProofType: 'Driving Licence', idProofNumber: 'KA01', label: 'incomplete Driving Licence' },
      { idProofType: 'Voter ID Card', idProofNumber: '12', label: 'invalid Voter ID (short)' },
      { idProofType: 'Voter ID Card', idProofNumber: '1234567890', label: 'invalid Voter ID (digits only)' },
      { idProofType: 'Other Government-Issued Photo ID', idProofNumber: '12', label: 'invalid Other Govt ID' }
    ];
    for (const tc of invalidIdCases) {
      const res = await requestJson(
        port,
        'POST',
        '/api/visitor/register',
        {
          name: 'Validation Check',
          phoneNumber: '9876543299',
          idProofType: tc.idProofType,
          idProofNumber: tc.idProofNumber,
          purpose: 'Official Meeting'
        },
        token
      );
      assert.strictEqual(res.status, 400, `Expected 400 for ${tc.label}`);
      assert.strictEqual(res.body.success, false);
    }

    // 3. Register visitor + encryption at rest + unique pass number
    const reg1 = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Ravi Kumar',
        phoneNumber: '9876543210',
        idProofType: 'Aadhaar Card',
        idProofNumber: '123456789012',
        purpose: 'Official Meeting'
      },
      token
    );
    assert.strictEqual(reg1.status, 200);
    assert.strictEqual(reg1.body.visitor.passNumber, 'PASS-O001');
    assert.strictEqual(reg1.body.visitor.hostEmployee, 'Mohamed Zahidulla');

    const rawDoc = await Visitor.findOne({ passNumber: 'PASS-O001' }).lean();
    assert(rawDoc.idProofNumber.startsWith('ENC:'), 'ID number must be encrypted at rest in MongoDB');

    // 4. Duplicate active visitor blocked
    const dupReg = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Ravi Kumar',
        phoneNumber: '9876543210',
        idProofType: 'Aadhaar Card',
        idProofNumber: '123456789012',
        purpose: 'Interview'
      },
      token
    );
    assert.strictEqual(dupReg.status, 400);

    // 5. Alternating host assignment for Project / Work Discussion
    const proj1 = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Anita Sharma',
        phoneNumber: '9123456780',
        idProofType: 'PAN Card',
        idProofNumber: 'ABCDE1234F',
        purpose: 'Project / Work Discussion'
      },
      token
    );
    assert.strictEqual(proj1.status, 200);

    const proj2 = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Vikram Patel',
        phoneNumber: '9123456781',
        idProofType: 'Other Government-Issued Photo ID',
        idProofNumber: 'GOV-998877',
        purpose: 'Project / Work Discussion'
      },
      token
    );
    assert.strictEqual(proj2.status, 200);
    assert.notStrictEqual(proj1.body.visitor.hostEmployee, proj2.body.visitor.hostEmployee);

    // 6. Updated host assignment passes (B K Bhojraj & Mohammed Ali Farooq)
    const docReg = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Doc Visitor',
        phoneNumber: '9123456782',
        idProofType: 'Passport',
        idProofNumber: 'P1234567',
        purpose: 'Document Submission / Collection'
      },
      token
    );
    assert.strictEqual(docReg.status, 200);
    assert.strictEqual(docReg.body.visitor.hostEmployee, 'B K Bhojraj');
    assert.strictEqual(docReg.body.visitor.designation, 'Administrative Executive');

    const delReg = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Delivery Visitor',
        phoneNumber: '9123456783',
        idProofType: 'Driving Licence',
        idProofNumber: 'KA0120200012345',
        purpose: 'Delivery / Pickup'
      },
      token
    );
    assert.strictEqual(delReg.status, 200);
    assert.strictEqual(delReg.body.visitor.hostEmployee, 'Mohammed Ali Farooq');
    assert.strictEqual(delReg.body.visitor.designation, 'Store Manager');

    const voterReg = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'Other Purpose Visitor',
        phoneNumber: '9123456784',
        idProofType: 'Voter ID Card',
        idProofNumber: 'ABC1234567',
        purpose: 'Other'
      },
      token
    );
    assert.strictEqual(voterReg.status, 200);
    assert.strictEqual(voterReg.body.visitor.hostEmployee, 'B K Bhojraj');
    assert.strictEqual(voterReg.body.visitor.passNumber, 'PASS-X001');

    // 6b. Visitor listing, search, inside, exited-today & status query validation
    const allVisitorsRes = await requestJson(port, 'GET', '/api/visitors', null, token);
    assert.strictEqual(allVisitorsRes.status, 200);
    assert.strictEqual(allVisitorsRes.body.length, 6);

    const searchVisitorsRes = await requestJson(port, 'GET', '/api/visitors?search=Ravi', null, token);
    assert.strictEqual(searchVisitorsRes.status, 200);
    assert.strictEqual(searchVisitorsRes.body.length, 1);

    const insideListRes = await requestJson(port, 'GET', '/api/visitors/inside', null, token);
    assert.strictEqual(insideListRes.status, 200);
    assert.strictEqual(insideListRes.body.length, 6);

    const validStatusRes = await requestJson(port, 'GET', '/api/visitors?status=INSIDE', null, token);
    assert.strictEqual(validStatusRes.status, 200);
    const badStatusRes = await requestJson(port, 'GET', '/api/visitors?status=UNKNOWN', null, token);
    assert.strictEqual(badStatusRes.status, 400);

    // 7. Exit recording, exited-today list & protected PDF downloads
    const exitRes = await requestJson(port, 'POST', '/api/visitor/exit', { passNumber: 'PASS-O001' }, token);
    assert.strictEqual(exitRes.status, 200);
    assert.strictEqual(exitRes.body.visitor.status, 'EXITED');

    const exitedTodayRes = await requestJson(port, 'GET', '/api/visitors/exited-today', null, token);
    assert.strictEqual(exitedTodayRes.status, 200);
    assert(exitedTodayRes.body.some((v) => v.passNumber === 'PASS-O001'));

    const gatePdf = await requestJson(port, 'GET', '/api/visitor/pdf/PASS-O001', null, token);
    assert.strictEqual(gatePdf.status, 200);
    assert.strictEqual(gatePdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    const exitPdf = await requestJson(port, 'GET', '/api/visitor/exit-pdf/PASS-O001', null, token);
    assert.strictEqual(exitPdf.status, 200);
    assert.strictEqual(exitPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // 8. Blocked visitor management + 2-out-of-3 screening
    const blockAdd = await requestJson(
      port,
      'POST',
      '/api/blocked/add',
      { passNumber: 'PASS-O001', reason: 'Security violation' },
      token
    );
    assert.strictEqual(blockAdd.status, 200);

    const blockedAttempt = await requestJson(
      port,
      'POST',
      '/api/visitor/register',
      {
        name: 'ravi kumar',
        phoneNumber: '9999999999',
        idProofType: 'Aadhaar Card',
        idProofNumber: '123456789012',
        purpose: 'Delivery / Pickup'
      },
      token
    );
    assert.strictEqual(blockedAttempt.status, 403);
    assert.strictEqual(blockedAttempt.body.accessDenied, true);

    // 8b. Blocked visitor deletion (valid + invalid ObjectId)
    const badBlockedId = await requestJson(port, 'DELETE', '/api/blocked/remove/invalid-id', null, token);
    assert.strictEqual(badBlockedId.status, 400);
    const validBlockedId = blockAdd.body.blockedVisitor.blockedId;
    const delBlockedRes = await requestJson(port, 'DELETE', `/api/blocked/remove/${validBlockedId}`, null, token);
    assert.strictEqual(delBlockedRes.status, 200);
    assert.strictEqual(delBlockedRes.body.success, true);

    // Re-add blocked visitor so step 10 reset assertion verifies clearing blockedvisitors
    const blockReAdd = await requestJson(
      port,
      'POST',
      '/api/blocked/add',
      { passNumber: 'PASS-O001', reason: 'Security violation' },
      token
    );
    assert.strictEqual(blockReAdd.status, 200);

    // 8c. Employee creation, update & validation (non-numeric ID & empty payload return 400)
    const empCreateRes = await requestJson(
      port,
      'POST',
      '/api/employees',
      {
        name: 'Audit Host',
        designation: 'Security Lead',
        department: 'Security',
        floor: 'Ground Floor',
        room: 'G09'
      },
      token
    );
    assert.strictEqual(empCreateRes.status, 201);
    const createdEmpId = empCreateRes.body.employee.employeeId;

    const empUpdateRes = await requestJson(
      port,
      'PUT',
      `/api/employees/${createdEmpId}`,
      { room: 'G10' },
      token
    );
    assert.strictEqual(empUpdateRes.status, 200);
    assert.strictEqual(empUpdateRes.body.employee.room, 'G10');

    // Clean up test employee so reset count assertion sees 10 seeded employees
    await Employee.deleteOne({ employeeId: createdEmpId });

    const badEmpId = await requestJson(port, 'PUT', '/api/employees/abc', { room: '999' }, token);
    assert.strictEqual(badEmpId.status, 400);
    const emptyEmpUpdate = await requestJson(port, 'PUT', '/api/employees/1', { name: '   ' }, token);
    assert.strictEqual(emptyEmpUpdate.status, 400);
    const noFieldsEmpUpdate = await requestJson(port, 'PUT', '/api/employees/1', {}, token);
    assert.strictEqual(noFieldsEmpUpdate.status, 400);

    // 8d. ID encryption & decryption failure detection
    const encSample = encrypt('123456789012');
    assert(encSample.startsWith('ENC:'));
    assert.strictEqual(decrypt(encSample), '123456789012');
    assert.throws(() => decrypt('ENC:short'), (err) => err.code === 'ID_DECRYPTION_FAILED');
    const tamperedBytes = Buffer.from(encSample.slice(4), 'base64');
    tamperedBytes[tamperedBytes.length - 1] ^= 0xff;
    assert.throws(
      () => decrypt(`ENC:${tamperedBytes.toString('base64')}`),
      (err) => err.code === 'ID_DECRYPTION_FAILED'
    );

    // 9. Daily Report, Date Validation & Landscape PDF
    const badDate1 = await requestJson(port, 'GET', '/api/reports/daily?date=bad-date', null, token);
    assert.strictEqual(badDate1.status, 400);
    const badDate2 = await requestJson(port, 'GET', '/api/reports/daily?date=2026-99-99', null, token);
    assert.strictEqual(badDate2.status, 400);
    const badDatePdf = await requestJson(port, 'GET', '/api/reports/daily/pdf?date=2026-02-30', null, token);
    assert.strictEqual(badDatePdf.status, 400);

    const reportPdf = await requestJson(port, 'GET', '/api/reports/daily/pdf', null, token);
    assert.strictEqual(reportPdf.status, 200);
    assert.strictEqual(reportPdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // 9b. Multiple CORS origins check
    const corsOrigin1 = await requestJson(port, 'GET', '/api/health', null, '', {
      Origin: 'http://localhost:5173'
    });
    assert.strictEqual(corsOrigin1.headers['access-control-allow-origin'], 'http://localhost:5173');
    const corsOrigin2 = await requestJson(port, 'GET', '/api/health', null, '', {
      Origin: 'https://gatepass-demo.vercel.app'
    });
    assert.strictEqual(corsOrigin2.headers['access-control-allow-origin'], 'https://gatepass-demo.vercel.app');
    const corsBlocked = await requestJson(port, 'GET', '/api/health', null, '', {
      Origin: 'https://unauthorized-origin.example'
    });
    assert.strictEqual(corsBlocked.headers['access-control-allow-origin'], undefined);

    // 10. Protected Reset Verification
    // 10a. Unconfirmed reset must fail (400) and NOT delete data
    const unconfirmedReset = await requestJson(
      port,
      'POST',
      '/api/admin/reset-demonstration-data',
      { userId: testAdminUser, password: testAdminPassword, confirmed: false },
      token
    );
    assert.strictEqual(unconfirmedReset.status, 400);
    assert.strictEqual(await Visitor.countDocuments(), 6);

    // 10b. Incorrect admin credentials must fail (401) and NOT delete data
    const wrongCredReset = await requestJson(
      port,
      'POST',
      '/api/admin/reset-demonstration-data',
      { userId: testAdminUser, password: 'WrongPassword', confirmed: true },
      token
    );
    assert.strictEqual(wrongCredReset.status, 401);
    assert.strictEqual(await Visitor.countDocuments(), 6);

    // 10c. Passwordless reset must fail (403) when demonstration reset guards are not satisfied
    const passwordlessBlocked = await requestJson(
      port,
      'POST',
      '/api/admin/reset-demonstration-data',
      { confirmed: true },
      token
    );
    assert.strictEqual(passwordlessBlocked.status, 403);
    assert.strictEqual(await Visitor.countDocuments(), 6);

    // 10d. Demo session access key & isolated demonstration reset guards
    process.env.DEMO_MODE = 'true';
    process.env.ALLOW_DEMO_RESET = 'true';
    process.env.DEMO_DATASET_DB = 'gatepass_demo_db';
    process.env.PROTECT_PRODUCTION_DATA = 'true';
    process.env.DEMO_ACCESS_KEY = 'TestDemoSecretKey!2026';

    const missingDemoKey = await requestJson(port, 'POST', '/api/auth/demo-session', {});
    assert.strictEqual(missingDemoKey.status, 401);

    const validDemoSession = await requestJson(port, 'POST', '/api/auth/demo-session', {}, '', {
      'x-demo-key': 'TestDemoSecretKey!2026'
    });
    assert.strictEqual(validDemoSession.status, 200);
    assert(validDemoSession.body.token);
    assert.strictEqual(validDemoSession.body.admin.isDemoSession, true);

    const demoStats = await requestJson(port, 'GET', '/api/dashboard/stats', null, validDemoSession.body.token);
    assert.strictEqual(demoStats.status, 200);

    // Non-demo database (gatepass_test_db) must reject reset even with demo env flags enabled
    const nonDemoDbReset = await requestJson(
      port,
      'POST',
      '/api/admin/reset-demonstration-data',
      { confirmed: true },
      validDemoSession.body.token
    );
    assert.strictEqual(nonDemoDbReset.status, 403);
    assert.strictEqual(await Visitor.countDocuments(), 6);

    // Production database protection must ALWAYS reject gatepass_db regardless of env flags or credentials
    assert.strictEqual(isProtectedDatabaseName('gatepass_db'), true);
    assert.strictEqual(isProtectedDatabaseName('GATEPASS_DB'), true);
    process.env.PROTECT_PRODUCTION_DATA = 'false';
    process.env.DEMO_DATASET_DB = 'gatepass_db';
    assert.strictEqual(
      isDemoResetAllowed('gatepass_db').allowed,
      false,
      'gatepass_db must never be allowed to reset even when PROTECT_PRODUCTION_DATA=false'
    );
    process.env.DEMO_DATASET_DB = 'gatepass_demo_db';
    assert.strictEqual(
      isDemoResetAllowed('gatepass_db').allowed,
      false,
      'gatepass_db must never be allowed to reset even when DEMO_DATASET_DB=gatepass_demo_db'
    );

    const originalDbName = mongoose.connection.name;
    try {
      mongoose.connection.name = 'gatepass_db';
      process.env.PROTECT_PRODUCTION_DATA = 'true';
      const prodProtectedReset = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { confirmed: true },
        validDemoSession.body.token
      );
      assert.strictEqual(prodProtectedReset.status, 403, 'Reset on gatepass_db must be rejected with PROTECT_PRODUCTION_DATA=true');

      process.env.PROTECT_PRODUCTION_DATA = 'false';
      process.env.DEMO_DATASET_DB = 'gatepass_db';
      const prodUnprotectedCredReset = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { userId: testAdminUser, password: testAdminPassword, confirmed: true },
        token
      );
      assert.strictEqual(
        prodUnprotectedCredReset.status,
        403,
        'Reset on gatepass_db must be rejected regardless of PROTECT_PRODUCTION_DATA or admin credentials'
      );
      assert.strictEqual(await Visitor.countDocuments(), 6);
    } finally {
      mongoose.connection.name = originalDbName;
    }

    // Isolated demo database validation conditions (keeping PROTECT_PRODUCTION_DATA=true)
    process.env.PROTECT_PRODUCTION_DATA = 'true';
    process.env.DEMO_MODE = 'true';
    process.env.ALLOW_DEMO_RESET = 'true';
    process.env.DEMO_DATASET_DB = 'gatepass_demo_db';
    assert.strictEqual(
      isDemoResetAllowed('gatepass_demo_db').allowed,
      true,
      'gatepass_demo_db must be allowed to reset with PROTECT_PRODUCTION_DATA=true when all demo flags match'
    );

    try {
      // Simulate isolated gatepass_demo_db connection name while running against disposable test DB
      mongoose.connection.name = 'gatepass_demo_db';

      // Reject when DEMO_MODE=false
      process.env.DEMO_MODE = 'false';
      assert.strictEqual(isDemoResetAllowed('gatepass_demo_db').allowed, false);
      const demoModeFalseReset = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { confirmed: true },
        validDemoSession.body.token
      );
      assert.strictEqual(demoModeFalseReset.status, 403);
      assert.strictEqual(await Visitor.countDocuments(), 6);
      process.env.DEMO_MODE = 'true';

      // Reject when ALLOW_DEMO_RESET=false
      process.env.ALLOW_DEMO_RESET = 'false';
      assert.strictEqual(isDemoResetAllowed('gatepass_demo_db').allowed, false);
      const allowDemoFalseReset = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { confirmed: true },
        validDemoSession.body.token
      );
      assert.strictEqual(allowDemoFalseReset.status, 403);
      assert.strictEqual(await Visitor.countDocuments(), 6);
      process.env.ALLOW_DEMO_RESET = 'true';

      // Reject when DEMO_DATASET_DB does not equal gatepass_demo_db
      process.env.DEMO_DATASET_DB = 'some_other_db';
      const wrongDemoDbReset = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { confirmed: true },
        validDemoSession.body.token
      );
      assert.strictEqual(wrongDemoDbReset.status, 403);
      assert.strictEqual(await Visitor.countDocuments(), 6);
      process.env.DEMO_DATASET_DB = 'gatepass_demo_db';

      // Reject attempts to select an arbitrary database via top-level or nested request body or query params
      const bodyDbOverrideAttempt = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { confirmed: true, database: 'gatepass_db' },
        validDemoSession.body.token
      );
      assert.strictEqual(bodyDbOverrideAttempt.status, 400);

      const nestedBodyDbOverrideAttempt = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        {
          confirmed: true,
          metadata: {
            config: {
              TargetDatabase: 'gatepass_db'
            }
          }
        },
        validDemoSession.body.token
      );
      assert.strictEqual(nestedBodyDbOverrideAttempt.status, 400);

      const arrayBodyDbOverrideAttempt = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        {
          confirmed: true,
          targets: [{ name: 'ok' }, { nested: { DbName: 'gatepass_demo_db' } }]
        },
        validDemoSession.body.token
      );
      assert.strictEqual(arrayBodyDbOverrideAttempt.status, 400);

      const queryDbOverrideAttempt = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data?db=gatepass_demo_db',
        { confirmed: true },
        validDemoSession.body.token
      );
      assert.strictEqual(queryDbOverrideAttempt.status, 400);

      const nestedQueryDbOverrideAttempt = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data?filter[0][MONGODB_DB_NAME]=gatepass_db',
        { confirmed: true },
        validDemoSession.body.token
      );
      assert.strictEqual(nestedQueryDbOverrideAttempt.status, 400);
      assert.strictEqual(await Visitor.countDocuments(), 6);

      // /api/auth/mode reports demoResetEnabled=true only when all isolated demo conditions hold
      const modeAllowed = await requestJson(port, 'GET', '/api/auth/mode');
      assert.strictEqual(modeAllowed.status, 200);
      assert.strictEqual(modeAllowed.body.demoMode, true);
      assert.strictEqual(modeAllowed.body.demoResetEnabled, true);

      // 10e. Valid isolated demo reset with ordinary nested metadata and PROTECT_PRODUCTION_DATA=true succeeds
      const validDemoReset = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data?source=dashboard',
        {
          confirmed: true,
          context: {
            reason: 'Scheduled demo reset',
            tags: ['demo', 'database-safe-label']
          }
        },
        validDemoSession.body.token
      );
      assert.strictEqual(validDemoReset.status, 200);
      assert.strictEqual(validDemoReset.body.success, true);
      assert.strictEqual(validDemoReset.body.message, 'System reset completed successfully.');
      assert.strictEqual(validDemoReset.body.database, 'gatepass_demo_db');

      const testBackupPath = path.join(__dirname, '..', 'backups', validDemoReset.body.backupFile);
      assert(fs.existsSync(testBackupPath), 'Pre-reset JSON backup must be created');
      const backupSnapshot = JSON.parse(fs.readFileSync(testBackupPath, 'utf8'));
      assert.strictEqual(backupSnapshot.database, 'gatepass_demo_db');
      assert.strictEqual(backupSnapshot.collections.employees.length, 10);
      fs.unlinkSync(testBackupPath);

      assert.strictEqual(await Visitor.countDocuments(), 0, 'Visitors must be cleared after reset');
      assert.strictEqual(await GatePass.countDocuments(), 0, 'Gate passes must be cleared after reset');
      assert.strictEqual(await BlockedVisitor.countDocuments(), 0, 'Blocked visitors must be cleared after reset');
      const preservedEmployees = await Employee.find({}).sort({ employeeId: 1 }).lean();
      assert.strictEqual(preservedEmployees.length, 10, 'Employees must be preserved after reset');
      assert.deepStrictEqual(
        preservedEmployees.map((e) => e.employeeId),
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        'All employee IDs 1..10 must be preserved after reset'
      );
      const resetCounters = await PassCounter.find({}).lean();
      assert.strictEqual(resetCounters.length, 11, 'All 11 purpose pass counters must be preserved after reset');
      assert(
        resetCounters.every((c) => c.lastNumber === 0),
        'All 11 pass counters must be reset to 0'
      );
      assert.strictEqual(await Admin.countDocuments(), 1, 'Admin account must be preserved after reset');

      const postResetPurposes = await requestJson(port, 'GET', '/api/purposes', null, validDemoSession.body.token);
      assert.strictEqual(postResetPurposes.status, 200);
      assert.strictEqual(postResetPurposes.body.length, 11, 'All 11 visit purposes must be preserved after reset');

      const postResetMappings = await requestJson(port, 'GET', '/api/purposes/mappings', null, validDemoSession.body.token);
      assert.strictEqual(postResetMappings.status, 200);
      assert.strictEqual(postResetMappings.body['Project / Work Discussion'].name, 'Hemanth M / Joshua Jebaasir A');

      // Verify pass numbering restarts at 001 and round-robin alternation still works after reset
      const postResetVisitor1 = await requestJson(
        port,
        'POST',
        '/api/visitor/register',
        {
          name: 'Post Reset Host1',
          phoneNumber: '9876500001',
          idProofType: 'Aadhaar Card',
          idProofNumber: '111122223333',
          purpose: 'Project / Work Discussion'
        },
        validDemoSession.body.token
      );
      assert.strictEqual(postResetVisitor1.status, 200);
      assert.strictEqual(postResetVisitor1.body.visitor.passNumber, 'PASS-P001');
      assert.strictEqual(postResetVisitor1.body.visitor.hostEmployee, 'Hemanth M');

      const postResetVisitor2 = await requestJson(
        port,
        'POST',
        '/api/visitor/register',
        {
          name: 'Post Reset Host2',
          phoneNumber: '9876500002',
          idProofType: 'Aadhaar Card',
          idProofNumber: '444455556666',
          purpose: 'Project / Work Discussion'
        },
        validDemoSession.body.token
      );
      assert.strictEqual(postResetVisitor2.status, 200);
      assert.strictEqual(postResetVisitor2.body.visitor.passNumber, 'PASS-P002');
      assert.strictEqual(postResetVisitor2.body.visitor.hostEmployee, 'Joshua Jebaasir A');

      // Concurrent HTTP reset requests cannot execute multiple resets (1 succeeds 200, 1 rejected 409)
      const concurrentHttpResets = await Promise.all([
        requestJson(port, 'POST', '/api/admin/reset-demonstration-data', { confirmed: true }, validDemoSession.body.token),
        requestJson(port, 'POST', '/api/admin/reset-demonstration-data', { confirmed: true }, validDemoSession.body.token)
      ]);
      const okHttpResets = concurrentHttpResets.filter((r) => r.status === 200);
      const conflictHttpResets = concurrentHttpResets.filter((r) => r.status === 409);
      assert.strictEqual(okHttpResets.length, 1, 'Only one concurrent HTTP reset may succeed');
      assert.strictEqual(conflictHttpResets.length, 1, 'Second concurrent HTTP reset must fail with 409');
      const httpConcurrentBackup = path.join(__dirname, '..', 'backups', okHttpResets[0].body.backupFile);
      if (fs.existsSync(httpConcurrentBackup)) {
        fs.unlinkSync(httpConcurrentBackup);
      }

      // Concurrent service calls must also be serialized / rejected with 409
      const concurrentResults = await Promise.allSettled([
        adminResetService.executeDemonstrationReset(),
        adminResetService.executeDemonstrationReset()
      ]);
      const fulfilledConcurrent = concurrentResults.filter((r) => r.status === 'fulfilled');
      const rejectedConcurrent = concurrentResults.filter((r) => r.status === 'rejected');
      assert.strictEqual(fulfilledConcurrent.length, 1, 'Only one concurrent reset may execute');
      assert.strictEqual(rejectedConcurrent.length, 1, 'Second concurrent reset must be rejected');
      assert.strictEqual(rejectedConcurrent[0].reason.statusCode, 409);
      const concurrentBackupPath = path.join(__dirname, '..', 'backups', fulfilledConcurrent[0].value.backupFile);
      if (fs.existsSync(concurrentBackupPath)) {
        fs.unlinkSync(concurrentBackupPath);
      }
    } finally {
      mongoose.connection.name = originalDbName;
    }

    // Verify reset endpoint remains protected against unauthenticated requests & rate limiting
    const unauthDemoReset = await requestJson(port, 'POST', '/api/admin/reset-demonstration-data', { confirmed: true });
    assert.strictEqual(unauthDemoReset.status, 401);

    let hitResetRateLimit = false;
    for (let i = 0; i < 35; i += 1) {
      const attempt = await requestJson(
        port,
        'POST',
        '/api/admin/reset-demonstration-data',
        { confirmed: false },
        validDemoSession.body.token
      );
      if (attempt.status === 429) {
        assert.strictEqual(
          attempt.body.message,
          'Too many application reset attempts. Please wait before trying again.'
        );
        hitResetRateLimit = true;
        break;
      }
      assert.strictEqual(attempt.status, 400);
    }
    assert(hitResetRateLimit, 'Expected HTTP 429 after repeated reset endpoint attempts');

    // Clean up demo env flags before subsequent credentialed auth tests
    delete process.env.DEMO_MODE;
    delete process.env.ALLOW_DEMO_RESET;
    delete process.env.DEMO_DATASET_DB;
    delete process.env.PROTECT_PRODUCTION_DATA;
    delete process.env.DEMO_ACCESS_KEY;

    // 11. Re-login after reset succeeds
    const postResetLogin = await requestJson(port, 'POST', '/api/auth/login', {
      userId: testAdminUser,
      password: testAdminPassword
    });
    assert.strictEqual(postResetLogin.status, 200);

    // 12. Persistent JWT revocation across server restart (stored as tokenHash + TTL)
    const revokedToken = postResetLogin.body.token;
    const logoutRes = await requestJson(port, 'POST', '/api/auth/logout', {}, revokedToken);
    assert.strictEqual(logoutRes.status, 200);
    const afterLogoutMe = await requestJson(port, 'GET', '/api/auth/me', null, revokedToken);
    assert.strictEqual(afterLogoutMe.status, 401);

    const revokedDocs = await RevokedToken.find({}).lean();
    assert.strictEqual(revokedDocs.length, 1);
    assert.notStrictEqual(revokedDocs[0].tokenHash, revokedToken, 'Raw JWT must never be stored in RevokedToken');
    assert(revokedDocs[0].expiresAt instanceof Date, 'RevokedToken must record expiresAt for TTL cleanup');

    // Simulate backend restart: close HTTP server & disconnect Mongoose, then start fresh
    await new Promise((r) => server.close(r));
    await mongoose.disconnect();
    server = await startServer();

    const afterRestartMe = await requestJson(port, 'GET', '/api/auth/me', null, revokedToken);
    assert.strictEqual(afterRestartMe.status, 401, 'Revoked JWT must remain rejected after backend restart');

    // 13. Login rate limiting returns HTTP 429 after repeated failed attempts
    let hitRateLimit = false;
    for (let i = 0; i < 12; i += 1) {
      const attempt = await requestJson(port, 'POST', '/api/auth/login', {
        userId: testAdminUser,
        password: 'WrongPasswordAttempt'
      });
      if (attempt.status === 429) {
        hitRateLimit = true;
        break;
      }
      assert.strictEqual(attempt.status, 401);
    }
    assert(hitRateLimit, 'Expected HTTP 429 after repeated failed login attempts');

    // 14. Disconnected MongoDB health check returns 503
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    const disconnectedHealth = await requestJson(port, 'GET', '/api/health');
    assert.strictEqual(disconnectedHealth.status, 503);
    assert.strictEqual(disconnectedHealth.body.status, 'error');
    assert.strictEqual(disconnectedHealth.body.database, 'disconnected');

    console.log('ALL AUTHENTICATION, RESET SECURITY, AND GATEPASS INTEGRATION TESTS PASSED!');
  } finally {
    if (server) {
      await new Promise((r) => server.close(r));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
