import React, { useEffect, useState } from 'react';
import { gatePassApi } from '../../services/api';
import { formatSlipDate, formatSlipTime } from '../../utils/formatters';

export default function ExitPassModal({ exitResult, onClose }) {
  const [pdfError, setPdfError] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    setPdfError('');
    setIsDownloading(false);
  }, [exitResult]);

  if (!exitResult || !exitResult.visitor) return null;

  const { visitor: v, duration } = exitResult;
  const entryDate = formatSlipDate(v.entryDateTime);
  const entryTime = formatSlipTime(v.entryDateTime);
  const exitTime = formatSlipTime(v.exitDateTime);

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    setPdfError('');
    setIsDownloading(true);
    try {
      await gatePassApi.downloadExitPassPdf(v.passNumber);
    } catch (err) {
      setPdfError(err.message || 'Failed to download Exit Pass PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div id="exit-pass-modal" className="modal active">
      <div className="modal-content pass-slip exit-slip">
        <div className="pass-header bg-danger-header">
          <h2>
            <i className="fa-solid fa-door-open" /> VISITOR EXIT PASS SLIP
          </h2>
          <p>Visitor Management Security System - Premises Departure</p>
        </div>

        <div className="pass-body" id="exit-slip-content">
          <div
            className="pass-number-badge"
            style={{ color: 'var(--danger-red)', borderColor: '#fca5a5', backgroundColor: '#fef2f2' }}
          >
            {v.passNumber} - EXITED
          </div>
          <div className="pass-row">
            <span>Visitor Name:</span> <span>{v.name}</span>
          </div>
          <div className="pass-row">
            <span>Phone Number:</span> <span>{v.phoneNumber}</span>
          </div>
          <div className="pass-row">
            <span>ID Proof Type:</span> <span>{v.idProofType}</span>
          </div>
          <div className="pass-row">
            <span>ID Proof Number:</span> <span>{v.idProofNumber}</span>
          </div>
          <div className="pass-row">
            <span>Purpose of Visit:</span> <span>{v.purpose}</span>
          </div>
          <div className="pass-row">
            <span>Host Employee:</span>{' '}
            <span>
              {v.hostEmployee}
              {v.designation ? ` (${v.designation})` : ''}
            </span>
          </div>
          <div className="pass-row">
            <span>Department:</span> <span>{v.department || '-'}</span>
          </div>
          <div className="pass-row">
            <span>Location:</span>{' '}
            <span>
              {v.floor || ''}, Room {v.room || ''}
            </span>
          </div>
          <div className="pass-row">
            <span>Entry Date:</span> <span>{entryDate}</span>
          </div>
          <div className="pass-row">
            <span>Entry Time:</span> <span>{entryTime}</span>
          </div>
          <div className="pass-row">
            <span>Exit Time:</span> <span>{exitTime}</span>
          </div>
          <div className="pass-row">
            <span>Visit Duration:</span>{' '}
            <span>
              <strong>{duration || '-'}</strong>
            </span>
          </div>
          <div className="pass-row">
            <span>Status:</span> <span className="badge badge-exited">EXITED</span>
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
            <i className="fa-solid fa-print" /> Print Exit Pass
          </button>
          <button
            type="button"
            className="btn btn-success"
            disabled={isDownloading}
            onClick={handleDownloadPdf}
          >
            <i className={`fa-solid ${isDownloading ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} />{' '}
            {isDownloading ? 'Downloading...' : 'Download Exit Pass PDF'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
