import React from 'react';

export default function ConfirmVisitorExitModal({ visitor, isProcessing, onConfirm, onCancel }) {
  if (!visitor) return null;

  return (
    <div id="exit-confirm-modal" className="modal active">
      <div
        className="modal-content"
        style={{
          maxWidth: '450px',
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
        }}
      >
        <div
          className="modal-header"
          style={{
            backgroundColor: '#ffffff',
            borderBottom: '1px solid var(--border-color)',
            padding: '18px 24px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: '#fee2e2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <i
                className="fa-solid fa-person-walking-arrow-right"
                style={{ color: '#dc2626', fontSize: '16px' }}
              />
            </div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: 'var(--navy-dark)' }}>
              Confirm Visitor Exit
            </h3>
          </div>
          <button type="button" className="close-btn" onClick={onCancel} style={{ fontSize: '20px' }}>
            &times;
          </button>
        </div>

        <div className="modal-body" style={{ padding: '24px' }}>
          <p style={{ fontSize: '14px', lineHeight: 1.6, color: '#475569', margin: '0 0 16px 0' }}>
            Are you sure you want to record the exit for this visitor?
          </p>
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '20px'
            }}
          >
            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>
              Selected Visitor:
            </div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--navy-dark)' }}>
              {visitor.passNumber} — {visitor.name}
            </div>
          </div>

          <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={isProcessing}>
              Cancel
            </button>
            <button
              type="button"
              id="btn-confirm-visitor-exit"
              className="btn btn-danger"
              disabled={isProcessing}
              onClick={onConfirm}
              style={{
                backgroundColor: '#dc2626',
                borderColor: '#dc2626',
                fontWeight: 600,
                padding: '10px 20px'
              }}
            >
              {isProcessing ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" /> Recording Exit...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-right-from-bracket" /> Confirm Exit
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
