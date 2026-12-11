import React, { useCallback, useEffect, useState } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { gatePassApi } from '../services/api';
import { formatDateTime, getTodayInputDate } from '../utils/formatters';

export default function ReportsPage() {
  const { refreshTick } = useGatePass();
  const [selectedDate, setSelectedDate] = useState(() => getTodayInputDate());
  const [reportRows, setReportRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const loadReport = useCallback(async (dateValue) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await gatePassApi.getDailyReport(dateValue);
      setReportRows(list || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load daily visitor report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(selectedDate);
  }, [loadReport, selectedDate, refreshTick]);

  const totalRegistered = reportRows.length;
  const totalExited = reportRows.filter((r) => r.status === 'EXITED').length;
  const currentlyInside = reportRows.filter((r) => r.status === 'INSIDE').length;

  const handlePrintReport = () => {
    let dateStr = '';
    if (selectedDate) {
      const parts = selectedDate.split('-');
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        dateStr = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
      }
    }
    if (!dateStr) {
      dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    const esc = (str) =>
      String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const rowsHtml = reportRows
      .map((r) => {
        const entryStr = formatDateTime(r.entryTime || r.entryDateTime);
        const exitRaw = r.exitTime || r.exitDateTime;
        const exitStr = !exitRaw || exitRaw === 'Still Inside' ? 'Still Inside' : formatDateTime(exitRaw);
        const durationVal = r.visitDuration || r.duration || '-';
        const floorVal = r.floorNumber || r.floor || '-';
        const roomVal = r.roomNumber || r.room || '-';

        return `
          <tr>
            <td><strong>${esc(r.passNumber || '-')}</strong></td>
            <td>${esc(r.name || '-')}</td>
            <td>${esc(r.phoneNumber || '-')}</td>
            <td>${esc(r.idProofType || '-')}</td>
            <td>${esc(r.idProofNumber || '-')}</td>
            <td>${esc(r.purpose || '-')}</td>
            <td>${esc(r.hostEmployee || '-')}</td>
            <td>${esc(floorVal)}</td>
            <td>${esc(roomVal)}</td>
            <td>${esc(entryStr)}</td>
            <td>${esc(exitStr)}</td>
            <td>${esc(r.status || 'INSIDE')}</td>
            <td><strong>${esc(durationVal)}</strong></td>
          </tr>`;
      })
      .join('');

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setErrorMsg('Pop-up blocked by browser. Please allow pop-ups for this site to print the report.');
      return;
    }
    setErrorMsg('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>GatePass Pro - Daily Visitor Report</title>
        <style>
          @page { size: landscape; margin: 12mm; }
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 11px; color: #1e293b; margin: 0; padding: 12px; }
          .report-header { text-align: center; margin-bottom: 16px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; }
          .report-header h1 { margin: 0 0 4px 0; font-size: 22px; color: #0f172a; }
          .report-header h2 { margin: 0 0 4px 0; font-size: 14px; color: #2563eb; font-weight: 600; }
          .report-header p { margin: 0; color: #64748b; font-size: 11px; }
          .summary-bar { display: flex; justify-content: space-around; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 6px; margin-bottom: 16px; font-weight: 600; }
          .summary-bar div span { color: #2563eb; font-size: 14px; font-weight: 700; }
          table { width: 100%; border-collapse: collapse; margin-top: 5px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background-color: #1e293b; color: #ffffff; font-weight: 600; font-size: 10px; text-transform: uppercase; }
          tr:nth-child(even) { background-color: #f8fafc; }
        </style>
      </head>
      <body>
        <div class="report-header">
          <h1>GatePass Pro</h1>
          <h2>Daily Visitor Report</h2>
          <p>Report Date: ${esc(dateStr)} | Generated On: ${esc(new Date().toLocaleTimeString())}</p>
        </div>
        <div class="summary-bar">
          <div>Total Registered: <span>${totalRegistered}</span></div>
          <div>Currently Inside: <span>${currentlyInside}</span></div>
          <div>Total Exited: <span>${totalExited}</span></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Pass Number</th><th>Name</th><th>Phone Number</th><th>ID Proof</th><th>ID Proof Number</th>
              <th>Purpose</th><th>Host Employee</th><th>Floor Number</th><th>Room Number</th>
              <th>Entry Time</th><th>Exit Time</th><th>Status</th><th>Visit Duration</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="13" style="text-align:center; padding: 16px;">No visitor activity recorded for this date.</td></tr>'}
          </tbody>
        </table>
        <script>window.onload = function() { window.print(); };</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setErrorMsg('');
    setIsDownloadingPdf(true);
    try {
      await gatePassApi.downloadDailyReportPdf(selectedDate);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download Daily Visitor Report PDF.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <section id="report-view" className="view-section active">
      {errorMsg && (
        <div
          className="alert"
          role="alert"
          style={{
            backgroundColor: '#fef2f2',
            color: '#b91c1c',
            border: '1px solid #fecaca',
            justifyContent: 'space-between'
          }}
        >
          <span>
            <i className="fa-solid fa-circle-exclamation" style={{ marginRight: '8px' }} />
            {errorMsg}
          </span>
          <button type="button" className="close-btn" onClick={() => setErrorMsg('')} style={{ fontSize: '16px' }}>
            &times;
          </button>
        </div>
      )}

      <div className="stats-grid report-stats-grid">
        <div className="stat-card">
          <div className="stat-icon bg-blue">
            <i className="fa-solid fa-users" />
          </div>
          <div className="stat-info">
            <h3>Total Registered</h3>
            <p id="report-stat-total">{totalRegistered}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-green">
            <i className="fa-solid fa-person-walking-arrow-right" />
          </div>
          <div className="stat-info">
            <h3>Total Exited</h3>
            <p id="report-stat-exited">{totalExited}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-purple">
            <i className="fa-solid fa-building-user" />
          </div>
          <div className="stat-info">
            <h3>Currently Inside</h3>
            <p id="report-stat-inside">{currentlyInside}</p>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>
            <i className="fa-solid fa-file-lines" /> Daily Visitor Report
          </h3>
          <div className="header-actions">
            <input
              type="date"
              id="report-date-filter"
              className="form-control"
              style={{ width: 'auto', padding: '4px 8px', fontSize: '13px' }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              title="Filter report by date"
            />
            <button type="button" className="btn btn-outline btn-sm" onClick={() => loadReport(selectedDate)}>
              <i className="fa-solid fa-rotate" /> Refresh Report
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePrintReport}>
              <i className="fa-solid fa-print" /> Print Report
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={isDownloadingPdf}
              onClick={handleDownloadPdf}
            >
              <i className={`fa-solid ${isDownloadingPdf ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} />{' '}
              {isDownloadingPdf ? 'Downloading...' : 'Download PDF'}
            </button>
          </div>
        </div>

        <div className="table-responsive horizontal-scroll">
          <table className="data-table report-table" id="daily-report-table">
            <thead>
              <tr>
                <th>Pass Number</th>
                <th>Name</th>
                <th>Phone Number</th>
                <th>ID Proof</th>
                <th>ID Proof Number</th>
                <th>Purpose</th>
                <th>Host Employee</th>
                <th>Floor Number</th>
                <th>Room Number</th>
                <th>Entry Time</th>
                <th>Exit Time</th>
                <th>Status</th>
                <th>Visit Duration</th>
              </tr>
            </thead>
            <tbody id="daily-report-tbody">
              {loading ? (
                <tr>
                  <td colSpan={13} className="text-center">
                    Loading daily report...
                  </td>
                </tr>
              ) : reportRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="text-center text-muted">
                    No visitor entries recorded for this date.
                  </td>
                </tr>
              ) : (
                reportRows.map((r) => {
                  const entryStr = formatDateTime(r.entryTime || r.entryDateTime);
                  const exitRaw = r.exitTime || r.exitDateTime;
                  const exitStr =
                    !exitRaw || exitRaw === 'Still Inside' ? 'Still Inside' : formatDateTime(exitRaw);
                  const statusVal = r.status || 'INSIDE';
                  const badgeClass = statusVal === 'INSIDE' ? 'badge-inside' : 'badge-exited';
                  const durationVal = r.visitDuration || r.duration || '-';

                  return (
                    <tr key={r.passNumber}>
                      <td>
                        <strong>{r.passNumber || '-'}</strong>
                      </td>
                      <td>{r.name || '-'}</td>
                      <td>{r.phoneNumber || '-'}</td>
                      <td>{r.idProofType || '-'}</td>
                      <td>{r.idProofNumber || '-'}</td>
                      <td>{r.purpose || '-'}</td>
                      <td>{r.hostEmployee || '-'}</td>
                      <td>{r.floorNumber || r.floor || '-'}</td>
                      <td>{r.roomNumber || r.room || '-'}</td>
                      <td>{entryStr}</td>
                      <td>{exitStr}</td>
                      <td>
                        <span className={`badge ${badgeClass}`}>{statusVal}</span>
                      </td>
                      <td>
                        <strong>{durationVal}</strong>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
