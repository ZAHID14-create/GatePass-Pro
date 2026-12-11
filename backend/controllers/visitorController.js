const { getAllPurposes } = require('../config/purposeMapping');
const gatePassService = require('../services/gatePassService');
const pdfService = require('../services/pdfService');

function getPurposes(req, res) {
  res.json(getAllPurposes());
}

async function getPurposeMappings(req, res, next) {
  try {
    const mappings = await gatePassService.getPurposeMappingsFromDb();
    res.json(mappings);
  } catch (err) {
    next(err);
  }
}

async function checkBlockedStep1(req, res, next) {
  try {
    const { name, phoneNumber } = req.body || {};
    if (!name || !phoneNumber || !gatePassService.isValidPhoneNumber(String(phoneNumber))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid name or 10-digit phone number.'
      });
    }
    const isBlocked = await gatePassService.isBlockedByNameAndPhone(name, phoneNumber);
    return res.json({
      success: true,
      blocked: isBlocked,
      message: isBlocked
        ? 'ACCESS DENIED\nThis visitor is in the blocked list. Visitor registration is not allowed.'
        : 'Check passed. Proceed to registration.'
    });
  } catch (err) {
    next(err);
  }
}

async function registerVisitor(req, res, next) {
  try {
    const visitor = await gatePassService.registerVisitor(req.body || {});
    res.json({
      success: true,
      message: 'Visitor registered successfully!',
      visitor
    });
  } catch (err) {
    next(err);
  }
}

async function getAllVisitors(req, res, next) {
  try {
    const { status, search } = req.query;
    if (status !== undefined) {
      const normalizedStatus = String(status).trim().toUpperCase();
      if (!['INSIDE', 'EXITED'].includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid visitor status. Allowed values are 'INSIDE' or 'EXITED'."
        });
      }
      const list = await gatePassService.getVisitorsByStatus(normalizedStatus);
      return res.json(list);
    }
    const list = await gatePassService.getAllVisitors(search || '');
    return res.json(list);
  } catch (err) {
    next(err);
  }
}

async function getVisitorsInside(req, res, next) {
  try {
    const inside = await gatePassService.getVisitorsByStatus('INSIDE');
    res.json(inside);
  } catch (err) {
    next(err);
  }
}

async function getTodayExitedVisitors(req, res, next) {
  try {
    const list = await gatePassService.getTodayExitedUnblockedVisitors();
    res.json(list);
  } catch (err) {
    next(err);
  }
}

async function recordVisitorExit(req, res, next) {
  try {
    const { passNumber } = req.body || {};
    const { visitor, duration } = await gatePassService.recordVisitorExit(passNumber);
    res.json({
      success: true,
      message: 'Visitor exit recorded successfully!',
      duration,
      visitor
    });
  } catch (err) {
    next(err);
  }
}

async function downloadGatePassPdf(req, res, next) {
  try {
    const visitor = await gatePassService.getVisitorByPassNumber(req.params.passNumber);
    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Pass number not found.' });
    }
    const pdfBuffer = await pdfService.generateGatePassPdfBuffer(visitor);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${visitor.passNumber}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

async function downloadExitPassPdf(req, res, next) {
  try {
    const visitor = await gatePassService.getVisitorByPassNumber(req.params.passNumber);
    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Pass number not found.' });
    }
    const pdfBuffer = await pdfService.generateExitPassPdfBuffer(visitor);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${visitor.passNumber}-EXIT.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPurposes,
  getPurposeMappings,
  checkBlockedStep1,
  registerVisitor,
  getAllVisitors,
  getVisitorsInside,
  getTodayExitedVisitors,
  recordVisitorExit,
  downloadGatePassPdf,
  downloadExitPassPdf
};
