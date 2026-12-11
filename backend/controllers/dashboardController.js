const gatePassService = require('../services/gatePassService');

async function getDashboardStats(req, res, next) {
  try {
    const todayVisitors = await gatePassService.getTodayVisitors();
    const blockedVisitors = await gatePassService.getAllBlockedVisitors();

    const totalToday = todayVisitors.length;
    const currentlyInside = todayVisitors.filter((v) => String(v.status).toUpperCase() === 'INSIDE').length;
    const exitedToday = todayVisitors.filter((v) => String(v.status).toUpperCase() === 'EXITED').length;

    res.json({
      totalToday,
      currentlyInside,
      exitedToday,
      totalBlocked: blockedVisitors.length,
      recentVisitors: todayVisitors
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardStats };
