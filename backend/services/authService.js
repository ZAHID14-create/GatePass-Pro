const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { signToken, revokeToken } = require('../utils/jwtUtil');

async function verifyAdminCredentials(userId, password) {
  const cleanUserId = typeof userId === 'string' ? userId.trim() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanUserId || !cleanPassword) {
    return null;
  }

  const admin = await Admin.findOne({ userId: cleanUserId, active: true }).select('+passwordHash');
  if (!admin) {
    return null;
  }

  const isMatch = await bcrypt.compare(cleanPassword, admin.passwordHash);
  if (!isMatch) {
    return null;
  }

  return admin;
}

async function loginAdmin(userId, password) {
  const cleanUserId = typeof userId === 'string' ? userId.trim() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanUserId || !cleanPassword) {
    const err = new Error('User ID and password are required.');
    err.statusCode = 400;
    throw err;
  }

  const admin = await verifyAdminCredentials(cleanUserId, cleanPassword);
  if (!admin) {
    const err = new Error('Invalid User ID or password.');
    err.statusCode = 401;
    throw err;
  }

  admin.lastLoginAt = new Date();
  await admin.save();

  const token = signToken(admin);
  return {
    token,
    admin: {
      id: String(admin._id),
      userId: admin.userId,
      name: admin.name,
      role: admin.role
    }
  };
}

async function logoutAdmin(token) {
  if (token) {
    await revokeToken(token);
  }
}

module.exports = {
  verifyAdminCredentials,
  loginAdmin,
  logoutAdmin
};
