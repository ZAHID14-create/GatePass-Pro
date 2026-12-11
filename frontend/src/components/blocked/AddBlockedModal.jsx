import React, { useEffect, useState } from 'react';

export default function AddBlockedModal({ visitor, isProcessing, errorMessage = '', onSubmit, onCancel }) {
  const [reason, setReason] = useState('');
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    setReason('');
    setErrorText('');
  }, [visitor]);

  if (!visitor) return null;

  const activeError = errorText || errorMessage;

  const handleSubmit = () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setErrorText('Reason is mandatory. Please enter a valid reason.');
      return;
    }
    setErrorText('');
    onSubmit(trimmed);
  };

  return (
    <div id="add-to-blocked-modal" className="modal active">
      <div
        className="modal-content"
        style={{
          maxWidth: '480px',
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
              <i className="fa-solid fa-user-slash" style={{ color: '#dc2626', fontSize: '16px' }} />
            </div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#dc2626' }}>
              Add to Blocked List
            </h3>
          </div>
          <button type="button" className="close-btn" onClick={onCancel} style={{ fontSize: '20px' }}>
            &times;
          </button>
        </div>

        <div className="modal-body" style={{ padding: '24px' }}>
          <p style={{ fontSize: '14px', lineHeight: 1.5, color: '#475569', margin: '0 0 16px 0' }}>
            Enter the reason for adding this visitor to the blocked list.
          </p>
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '16px'
            }}
          >
            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '2px' }}>
              Selected Visitor:
            </div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--navy-dark)' }}>
              <strong>{visitor.name}</strong> (Pass: <code>{visitor.passNumber}</code>) &bull; Phone:{' '}
              {visitor.phoneNumber}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '8px' }}>
            <label
              htmlFor="add-block-reason"
              style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}
            >
              Reason *
            </label>
            <textarea
              id="add-block-reason"
              className="form-control"
              rows={4}
              placeholder="Enter reason..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              autoFocus
              style={{
                width: '100%',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '10px',
                fontFamily: 'inherit',
                fontSize: '14px',
                resize: 'vertical'
              }}
            />
            {activeError && (
              <div role="alert" style={{ color: '#dc2626', fontSize: '12.5px', marginTop: '6px', fontWeight: 500 }}>
                {activeError}
              </div>
            )}
          </div>

          <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={isProcessing}>
              Cancel
            </button>
            <button
              type="button"
              id="btn-submit-add-blocked"
              className="btn btn-danger"
              disabled={isProcessing}
              onClick={handleSubmit}
              style={{ backgroundColor: '#dc2626', borderColor: '#dc2626', fontWeight: 600, padding: '10px 20px' }}
            >
              {isProcessing ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" /> Adding...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-user-slash" /> Add to Blocked List
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
