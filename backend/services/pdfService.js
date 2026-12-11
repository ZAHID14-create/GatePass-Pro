const PDFDocument = require('pdfkit');
const { formatSlipDate, formatSlipTime, calculateDuration } = require('../utils/dateTimeUtil');

function generateGatePassPdfBuffer(visitor) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(18).fillColor('#0f172a').text('GATE PASS SLIP', { align: 'center' });
    doc.font('Helvetica-Oblique').fontSize(10).fillColor('#64748b').text('Visitor Management Security System', { align: 'center' });
    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#2563eb').text(`Pass Number: ${visitor.passNumber}`, { align: 'center' });
    doc.moveDown(1);

    const rows = [
      ['Visitor Name', visitor.name],
      ['Phone Number', visitor.phoneNumber],
      ['ID Proof Type', visitor.idProofType],
      ['ID Proof Number', visitor.idProofNumber],
      ['Purpose of Visit', visitor.purpose],
      ['Host Employee', `${visitor.hostEmployee}${visitor.designation ? ` (${visitor.designation})` : ''}`],
      ['Department', visitor.department || '-'],
      ['Location', `${visitor.floor || ''}, Room ${visitor.room || ''}`],
      ['Entry Date', formatSlipDate(visitor.entryDateTime)],
      ['Entry Time', formatSlipTime(visitor.entryDateTime)]
    ];

    drawKeyValueTable(doc, rows);
    doc.end();
  });
}

function generateExitPassPdfBuffer(visitor) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(18).fillColor('#0f172a').text('GATEPASS PRO', { align: 'center' });
    doc.font('Helvetica-Oblique').fontSize(10).fillColor('#64748b').text('Visitor Exit Slip - Premises Departure Record', { align: 'center' });
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(13).fillColor('#dc2626').text(`EXIT PASS: ${visitor.passNumber}`, { align: 'center' });
    doc.moveDown(1);

    const duration = calculateDuration(visitor.entryDateTime, visitor.exitDateTime);
    const rows = [
      ['Pass Number', visitor.passNumber],
      ['Visitor Name', visitor.name],
      ['Phone Number', visitor.phoneNumber],
      ['ID Proof Type', visitor.idProofType],
      ['ID Proof Number', visitor.idProofNumber],
      ['Purpose of Visit', visitor.purpose],
      ['Host Employee', `${visitor.hostEmployee || ''}${visitor.designation ? ` (${visitor.designation})` : ''}`],
      ['Department', visitor.department || '-'],
      ['Location', `${visitor.floor || ''}, Room ${visitor.room || ''}`],
      ['Entry Date', formatSlipDate(visitor.entryDateTime)],
      ['Entry Time', formatSlipTime(visitor.entryDateTime)],
      ['Exit Time', visitor.exitDateTime ? formatSlipTime(visitor.exitDateTime) : 'Recorded at Exit'],
      ['Visit Duration', duration],
      ['Status', visitor.status || 'EXITED']
    ];

    drawKeyValueTable(doc, rows);
    doc.moveDown(1.5);
    doc.font('Helvetica-Oblique').fontSize(10).fillColor('#64748b').text('Departure recorded successfully. Security verification complete.', { align: 'center' });
    doc.end();
  });
}

function generateDailyReportPdfBuffer(reportDateStr, visitors) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 20 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const totalRegistered = visitors.length;
    const totalExited = visitors.filter((v) => v.status === 'EXITED').length;
    const currentlyInside = visitors.filter((v) => v.status === 'INSIDE').length;

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a').text('GatePass Pro - Daily Visitor Report', { align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text(
      `Report Date: ${reportDateStr}  |  Generated On: ${formatSlipDate(new Date())} ${formatSlipTime(new Date())}  |  Enterprise Security Desk`,
      { align: 'center' }
    );
    doc.moveDown(0.7);

    // Summary boxes
    const startX = 20;
    const ySum = doc.y;
    const boxW = (doc.page.width - 40) / 3;
    const summaryBoxes = [
      { label: `Total Visitors Registered: ${totalRegistered}`, bg: '#eff6ff' },
      { label: `Currently Inside: ${currentlyInside}`, bg: '#f0fdf4' },
      { label: `Total Visitors Exited: ${totalExited}`, bg: '#fef2f2' }
    ];
    summaryBoxes.forEach((b, idx) => {
      const bx = startX + idx * boxW;
      doc.rect(bx, ySum, boxW - 4, 24).fillAndStroke(b.bg, '#cbd5e1');
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1e293b').text(b.label, bx, ySum + 7, { width: boxW - 4, align: 'center' });
    });

    doc.y = ySum + 34;

    const headers = [
      'Pass Number', 'Name', 'Phone Number', 'ID Proof', 'ID Proof Number',
      'Purpose', 'Host Employee', 'Floor', 'Room',
      'Entry Time', 'Exit Time', 'Status', 'Visit Duration'
    ];
    const colWidths = [58, 68, 56, 54, 64, 70, 68, 42, 36, 54, 54, 44, 134];

    let curY = doc.y;
    const rowHeight = 22;

    const drawHeaderRow = (yPos) => {
      let x = startX;
      headers.forEach((h, i) => {
        doc.rect(x, yPos, colWidths[i], rowHeight).fillAndStroke('#1e293b', '#334155');
        doc.font('Helvetica-Bold').fontSize(7).fillColor('#ffffff').text(h, x + 3, yPos + 7, { width: colWidths[i] - 6, align: 'center', ellipsis: true });
        x += colWidths[i];
      });
    };

    drawHeaderRow(curY);
    curY += rowHeight;

    if (visitors.length === 0) {
      const totalW = colWidths.reduce((a, b) => a + b, 0);
      doc.rect(startX, curY, totalW, 24).fillAndStroke('#ffffff', '#cbd5e1');
      doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text('No visitor entries recorded for this date.', startX, curY + 7, { width: totalW, align: 'center' });
    } else {
      visitors.forEach((v, idx) => {
        if (curY + rowHeight > doc.page.height - 30) {
          doc.addPage({ size: 'A4', layout: 'landscape', margin: 20 });
          curY = 25;
          drawHeaderRow(curY);
          curY += rowHeight;
        }
        const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        const rowValues = [
          v.passNumber || '-',
          v.name || '-',
          v.phoneNumber || '-',
          v.idProofType || '-',
          v.idProofNumber || '-',
          v.purpose || '-',
          v.hostEmployee || '-',
          v.floorNumber || v.floor || '-',
          v.roomNumber || v.room || '-',
          v.entryTime ? formatSlipTime(v.entryTime) : '-',
          v.exitTime && v.exitTime !== 'Still Inside' ? formatSlipTime(v.exitTime) : 'Still Inside',
          v.status || '-',
          v.visitDuration || v.duration || '-'
        ];
        let x = startX;
        rowValues.forEach((val, i) => {
          doc.rect(x, curY, colWidths[i], rowHeight).fillAndStroke(bg, '#cbd5e1');
          doc.font(i === 0 || i === 11 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7).fillColor('#1e293b').text(String(val), x + 3, curY + 7, {
            width: colWidths[i] - 6,
            align: i >= 7 && i <= 11 ? 'center' : 'left',
            ellipsis: true
          });
          x += colWidths[i];
        });
        curY += rowHeight;
      });
    }

    doc.end();
  });
}

function drawKeyValueTable(doc, rows) {
  const startX = 60;
  const col1W = 170;
  const col2W = 305;
  const rowH = 26;
  let y = doc.y;

  rows.forEach(([label, value], index) => {
    const bg = index % 2 === 0 ? '#ffffff' : '#f8fafc';
    doc.rect(startX, y, col1W, rowH).fillAndStroke(bg, '#cbd5e1');
    doc.rect(startX + col1W, y, col2W, rowH).fillAndStroke(bg, '#cbd5e1');

    doc.font('Helvetica-Bold').fontSize(10).fillColor('#1e293b').text(String(label), startX + 8, y + 8, { width: col1W - 16 });
    doc.font('Helvetica').fontSize(10).fillColor('#334155').text(String(value || '-'), startX + col1W + 8, y + 8, { width: col2W - 16, ellipsis: true });
    y += rowH;
  });
  doc.y = y;
}

module.exports = {
  generateGatePassPdfBuffer,
  generateExitPassPdfBuffer,
  generateDailyReportPdfBuffer
};
