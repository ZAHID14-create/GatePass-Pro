import React from 'react';

export default function ResetConfirmationModal({ isOpen, isResetting, errorMessage, onConfirm, onCancel }) {
  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isResetting) return;
    onConfirm({ confirmed: true });
  };

  return (
    <div id="reset-data-modal" className="modal active" role="dialog" aria-modal="true" aria-labelledby="reset-modal-title">
      <div
        className="modal-content"
        style={{
          maxWidth: '500px',
          borderRadius: '12px',
          overflow: 'hidden',
          borderTop: '4px solid var(--navy-dark)',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)'
        }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body" style={{ padding: '28px 24px 24px', backgroundColor: '#ffffff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: '#fee2e2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <i className="fa-solid fa-arrow-rotate-left" aria-hidden="true" style={{ color: '#dc2626', fontSize: '16px' }} />
              </div>
              <p
                id="reset-modal-title"
                style={{
                  margin: 0,
                  fontSize: '17px',
                  fontWeight: 700,
                  color: 'var(--navy-dark)',
                  lineHeight: 1.4
                }}
              >
                Are you sure you want to Reset?
              </p>
            </div>

            {errorMessage && (
              <div className="login-error-alert" role="alert" id="reset-auth-error" style={{ marginTop: '18px', marginBottom: 0 }}>
                <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
              <button type="button" id="btn-cancel-reset" className="btn btn-outline" onClick={onCancel} disabled={isResetting}>
                Cancel
              </button>
              <button
                type="submit"
                id="btn-confirm-reset"
                className="btn btn-danger"
                disabled={isResetting}
                style={{ backgroundColor: '#dc2626', borderColor: '#dc2626', fontWeight: 600, padding: '10px 20px' }}
              >
                {isResetting ? (
                  <span role="status" aria-live="polite" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> Resetting...
                  </span>
                ) : (
                  <>
                    <i className="fa-solid fa-arrow-rotate-left" aria-hidden="true" /> Confirm &amp; Reset
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
