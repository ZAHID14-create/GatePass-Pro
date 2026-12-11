const Admin = require('../models/Admin');
const { verifyToken } = require('../utils/jwtUtil');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.'
      });
    }

    const token = authHeader.slice(7).trim();
    const decoded = await verifyToken(token);
    if (!decoded || !decoded.sub) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    const admin = await Admin.findById(decoded.sub);
    if (!admin || !admin.active || admin.role !== 'ADMIN') {
      return res.status(401).json({
        success: false,
        message: 'Administrator account is inactive or unauthorized.'
      });
    }

    req.admin = admin;
    req.authToken = token;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token. Please log in again.'
    });
  }
}

module.exports = { requireAuth };
