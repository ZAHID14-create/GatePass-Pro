const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./authRoutes');
const { requireAuth } = require('../middleware/authMiddleware');
const { resetRateLimiter } = require('../middleware/rateLimitMiddleware');
const dashboardController = require('../controllers/dashboardController');
const visitorController = require('../controllers/visitorController');
const blockedVisitorController = require('../controllers/blockedVisitorController');
const reportController = require('../controllers/reportController');
const employeeController = require('../controllers/employeeController');
const adminController = require('../controllers/adminController');

const router = express.Router();

// Public health check
router.get('/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ok' : 'error',
    database: isConnected ? 'connected' : 'disconnected'
  });
});

// Authentication routes (/api/auth/login, /api/auth/me, /api/auth/logout)
router.use('/auth', authRoutes);

// Protect all operational application endpoints
router.use(requireAuth);

// Purpose & Dashboard
router.get('/purposes', visitorController.getPurposes);
router.get('/purposes/mappings', visitorController.getPurposeMappings);
router.get('/dashboard/stats', dashboardController.getDashboardStats);

// Visitor Registration, Listing, Exit & PDFs
router.post('/visitor/check-blocked-step1', visitorController.checkBlockedStep1);
router.post('/visitor/register', visitorController.registerVisitor);
router.get('/visitors', visitorController.getAllVisitors);
router.get('/visitors/inside', visitorController.getVisitorsInside);
router.get('/visitors/exited-today', visitorController.getTodayExitedVisitors);
router.post('/visitor/exit', visitorController.recordVisitorExit);
router.get('/visitor/pdf/:passNumber', visitorController.downloadGatePassPdf);
router.get('/visitor/exit-pdf/:passNumber', visitorController.downloadExitPassPdf);

// Blocked Visitors Management
router.get('/blocked', blockedVisitorController.getAllBlockedVisitors);
router.post('/blocked/add', blockedVisitorController.addBlockedVisitor);
router.delete('/blocked/remove/:id', blockedVisitorController.removeBlockedVisitor);

// Reports
router.get('/reports/daily', reportController.getDailyReport);
router.get('/reports/daily/pdf', reportController.downloadDailyReportPdf);

// Employee Management
router.get('/employees', employeeController.getAllEmployees);
router.post('/employees', employeeController.createEmployee);
router.put('/employees/:employeeId', employeeController.updateEmployee);

// Protected Admin Application Reset
router.post('/admin/reset-demonstration-data', resetRateLimiter, adminController.resetDemonstrationData);

module.exports = router;
