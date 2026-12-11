import React, { useEffect, useState } from 'react';
import { gatePassApi } from '../../services/api';
import { formatSlipDate, formatSlipTime } from '../../utils/formatters';

export default function GatePassModal({ visitor, onClose }) {
  const [pdfError, setPdfError] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    setPdfError('');
    setIsDownloading(false);
  }, [visitor]);

  if (!visitor) return null;

  const entryDate = formatSlipDate(visitor.entryDateTime);
  const entryTime = formatSlipTime(visitor.entryDateTime);

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    setPdfError('');
    setIsDownloading(true);
    try {
      await gatePassApi.downloadGatePassPdf(visitor.passNumber);
    } catch (err) {
      setPdfError(err.message || 'Failed to download Gate Pass PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div id="gate-pass-modal" className="modal active">
      <div className="modal-content pass-slip">
        <div className="pass-header">
          <h2>
            <i className="fa-solid fa-building-shield" /> GATE PASS SLIP
          </h2>
          <p>Visitor Management Security System</p>
        </div>

        <div className="pass-body" id="pass-slip-content">
          <div className="pass-number-badge">{visitor.passNumber}</div>
          <div className="pass-row">
            <span>Visitor Name:</span> <span>{visitor.name}</span>
          </div>
          <div className="pass-row">
            <span>Phone Number:</span> <span>{visitor.phoneNumber}</span>
          </div>
          <div className="pass-row">
            <span>ID Proof Type:</span> <span>{visitor.idProofType}</span>
          </div>
          <div className="pass-row">
            <span>ID Proof Number:</span> <span>{visitor.idProofNumber}</span>
          </div>
          <div className="pass-row">
            <span>Purpose of Visit:</span> <span>{visitor.purpose}</span>
          </div>
          <div className="pass-row">
            <span>Host Employee:</span>{' '}
            <span>
              {visitor.hostEmployee}
              {visitor.designation ? ` (${visitor.designation})` : ''}
            </span>
          </div>
          <div className="pass-row">
            <span>Department:</span> <span>{visitor.department || '-'}</span>
          </div>
          <div className="pass-row">
            <span>Location:</span>{' '}
            <span>
              {visitor.floor || ''}, Room {visitor.room || ''}
            </span>
          </div>
          <div className="pass-row">
            <span>Entry Date:</span> <span>{entryDate}</span>
          </div>
          <div className="pass-row">
            <span>Entry Time:</span> <span>{entryTime}</span>
          </div>
          {pdfError && (
            <div className="login-error-alert" role="alert" style={{ marginTop: '14px', marginBottom: 0 }}>
              <i className="fa-solid fa-circle-exclamation" />
              <span>{pdfError}</span>
            </div>
          )}
        </div>

        <div className="pass-footer">
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <i className="fa-solid fa-print" /> Print Gate Pass
          </button>
          <button
            type="button"
            className="btn btn-success"
            disabled={isDownloading}
            onClick={handleDownloadPdf}
          >
            <i className={`fa-solid ${isDownloading ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} />{' '}
            {isDownloading ? 'Downloading...' : 'Download Gate Pass PDF'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
