const mongoose = require('mongoose');
const adminResetService = require('../services/adminResetService');
const authService = require('../services/authService');
const { isDemoResetAllowed } = require('../config/demoConfig');

async function resetDemonstrationData(req, res, next) {
  try {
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
