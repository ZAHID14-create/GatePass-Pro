const gatePassService = require('../services/gatePassService');
const pdfService = require('../services/pdfService');
const { getKolkataDateString, formatSlipDate } = require('../utils/dateTimeUtil');

async function getDailyReport(req, res, next) {
  try {
    const dateParam = req.query.date || getKolkataDateString();
    const report = await gatePassService.getDailyReport(dateParam);
    res.json(report);
  } catch (err) {
    next(err);
  }
}

async function downloadDailyReportPdf(req, res, next) {
  try {
    const dateParam = req.query.date ? String(req.query.date).trim() : getKolkataDateString();
    const reportRows = await gatePassService.getDailyReport(dateParam);
    const formattedDate = formatSlipDate(new Date(`${dateParam}T12:00:00.000+05:30`));
    const pdfBuffer = await pdfService.generateDailyReportPdfBuffer(formattedDate, reportRows);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="GatePass-Daily-Report-${dateParam}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDailyReport,
  downloadDailyReportPdf
};
