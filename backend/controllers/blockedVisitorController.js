const gatePassService = require('../services/gatePassService');

async function getAllBlockedVisitors(req, res, next) {
  try {
    const list = await gatePassService.getAllBlockedVisitors();
    res.json(list);
  } catch (err) {
    next(err);
  }
}

async function addBlockedVisitor(req, res, next) {
  try {
    const { passNumber, reason } = req.body || {};
    const blockedVisitor = await gatePassService.addBlockedVisitor(passNumber, reason);
    res.json({
      success: true,
      message: 'Visitor successfully added to the blocked list.',
      blockedVisitor
    });
  } catch (err) {
    next(err);
  }
}

async function removeBlockedVisitor(req, res, next) {
  try {
    const removed = await gatePassService.removeBlockedVisitor(req.params.id);
    if (!removed) {
      return res.status(404).json({
        success: false,
        message: 'Record not found.'
      });
    }
    res.json({
      success: true,
      message: 'Blocked visitor record removed successfully.'
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAllBlockedVisitors,
  addBlockedVisitor,
  removeBlockedVisitor
};
