const mongoose = require('mongoose');
const adminResetService = require('../services/adminResetService');
const authService = require('../services/authService');
const { isDemoResetAllowed } = require('../config/demoConfig');

const FORBIDDEN_DB_PARAM_KEYS = new Set([
  'db',
  'dbname',
  'database',
  'databasename',
  'targetdb',
  'targetdatabase',
  'demodb',
  'demodatasetdb',
  'demo_dataset_db',
  'mongodburi',
  'mongodb_uri',
  'mongodbdbname',
  'mongodb_db_name'
]);

function hasForbiddenDbParam(value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object') {
    return false;
  }
  if (seen.has(value)) {
    return false;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenDbParam(item, seen));
  }

  return Object.keys(value).some((key) => {
    const normalizedKey = String(key).trim().toLowerCase();
    if (FORBIDDEN_DB_PARAM_KEYS.has(normalizedKey)) {
      return true;
    }
    return hasForbiddenDbParam(value[key], seen);
  });
}

async function resetDemonstrationData(req, res, next) {
  try {
    if (hasForbiddenDbParam(req.body) || hasForbiddenDbParam(req.query) || hasForbiddenDbParam(req.params)) {
      return res.status(400).json({
        success: false,
        message: 'Reset rejected: database selection via request parameters is not allowed.'
      });
    }

    const { userId, password, confirmed } = req.body || {};

    if (confirmed !== true) {
      return res.status(400).json({
        success: false,
        message: 'Explicit confirmation is required before resetting application data.'
      });
    }

    const hasCredentials = Boolean(
      (typeof userId === 'string' && userId.trim()) || (typeof password === 'string' && password.length > 0)
    );

    console.info('[AdminReset] Request received:', {
      method: req.method,
      path: req.originalUrl,
      database: mongoose.connection.name || 'disconnected',
      confirmed: confirmed === true,
      hasCredentials,
      requestCount: req.rateLimit ? req.rateLimit.current : null,
      limit: req.rateLimit ? req.rateLimit.limit : null
    });

    if (hasCredentials) {
      if (!userId || !String(userId).trim() || !password || !String(password)) {
        return res.status(400).json({
          success: false,
          message: 'Administrator User ID and Password are required to reset the application.'
        });
      }

      const verifiedAdmin = await authService.verifyAdminCredentials(userId, password);
      if (!verifiedAdmin || verifiedAdmin.userId !== req.admin.userId) {
        return res.status(401).json({
          success: false,
          message: 'Invalid administrator credentials. Application reset aborted.'
        });
      }
    } else {
      const demoResetCheck = isDemoResetAllowed(mongoose.connection.name);
      if (!demoResetCheck.allowed) {
        return res.status(403).json({
          success: false,
          message: demoResetCheck.reason
        });
      }
    }

    const result = await adminResetService.executeDemonstrationReset();
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { resetDemonstrationData };
