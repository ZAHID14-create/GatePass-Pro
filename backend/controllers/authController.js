const mongoose = require('mongoose');
const Admin = require('../models/Admin');
const authService = require('../services/authService');
const { signToken } = require('../utils/jwtUtil');
const {
  isDemoModeEnabled,
  isPublicDemoGuardSatisfied,
  verifyDemoAccessKey,
  isDemoResetAllowed
} = require('../config/demoConfig');

async function getAuthMode(req, res) {
  const demoMode = isDemoModeEnabled() && isPublicDemoGuardSatisfied();
  const demoResetCheck = isDemoResetAllowed(mongoose.connection.name);
  res.json({
    success: true,
    demoMode,
    demoResetEnabled: demoResetCheck.allowed,
    requiresDemoAccessKey: Boolean(process.env.DEMO_ACCESS_KEY && process.env.DEMO_ACCESS_KEY.trim())
  });
}

async function createDemoSession(req, res, next) {
  try {
    if (!isDemoModeEnabled()) {
      return res.status(403).json({
        success: false,
        message: 'Demonstration mode is not enabled on this server.'
      });
    }

    if (!isPublicDemoGuardSatisfied()) {
      return res.status(403).json({
        success: false,
        message: 'Public demonstration mode requires DEMO_ACCESS_KEY configuration.'
      });
    }

    const providedKey = req.headers['x-demo-key'] || (req.body && req.body.demoKey) || '';
    if (!verifyDemoAccessKey(providedKey)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or missing demonstration access key.'
      });
    }

    const preferredUserId = (process.env.DEMO_ADMIN_USER_ID || process.env.ADMIN_USER_ID || '').trim();
    let admin = null;
    if (preferredUserId) {
      admin = await Admin.findOne({ userId: preferredUserId, active: true, role: 'ADMIN' });
    }
    if (!admin) {
      admin = await Admin.findOne({ active: true, role: 'ADMIN' }).sort({ createdAt: 1 });
    }
    if (!admin) {
      return res.status(503).json({
        success: false,
        message: 'No active administrator account is available for demonstration mode.'
      });
    }

    const demoExpiresIn = (process.env.DEMO_JWT_EXPIRES_IN || '2h').trim();
    const token = signToken(admin, { isDemoSession: true, expiresIn: demoExpiresIn });

    res.json({
      success: true,
      message: 'Demonstration session initialized.',
      demoMode: true,
      token,
      admin: {
        id: String(admin._id),
        userId: admin.userId,
        name: admin.name,
        role: admin.role,
        isDemoSession: true
      }
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { userId, password } = req.body || {};
    const result = await authService.loginAdmin(userId, password);
    res.json({
      success: true,
      message: 'Authentication successful.',
      token: result.token,
      admin: result.admin
    });
  } catch (err) {
    next(err);
  }
}

async function getCurrentAdmin(req, res) {
  res.json({
    success: true,
    admin: {
      id: String(req.admin._id),
      userId: req.admin.userId,
      name: req.admin.name,
      role: req.admin.role
    }
  });
}

async function logout(req, res, next) {
  try {
    await authService.logoutAdmin(req.authToken);
    res.json({
      success: true,
      message: 'Logged out successfully.'
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAuthMode,
  createDemoSession,
  login,
  getCurrentAdmin,
  logout
};
