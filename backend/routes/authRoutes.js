const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const { loginRateLimiter, demoSessionRateLimiter } = require('../middleware/rateLimitMiddleware');

const router = express.Router();

router.get('/mode', authController.getAuthMode);
router.post('/demo-session', demoSessionRateLimiter, authController.createDemoSession);
router.post('/login', loginRateLimiter, authController.login);
router.get('/me', requireAuth, authController.getCurrentAdmin);
router.post('/logout', requireAuth, authController.logout);

module.exports = router;
