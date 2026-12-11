import React from 'react';
import { useAuth } from '../../context/AuthenticationContext';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isCheckingAuth, authError, retryDemoSession } = useAuth();

  if (isCheckingAuth) {
    return (
      <div className="login-page-container">
        <div className="login-card" style={{ textAlign: 'center', padding: '40px 32px' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '28px', color: 'var(--primary-blue)' }} />
          <p style={{ marginTop: '14px', color: '#475569', fontWeight: 500 }}>Initializing GatePass Pro...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="login-page-container">
        <div className="login-card" style={{ textAlign: 'center', padding: '36px 32px', maxWidth: '460px' }}>
          <div style={{ marginBottom: '14px' }}>
            <i className="fa-solid fa-shield-halved" style={{ fontSize: '30px', color: '#dc2626' }} />
          </div>
          <h2 style={{ margin: '0 0 10px', color: 'var(--navy-dark)', fontSize: '20px' }}>
            GatePass Pro Unavailable
          </h2>
          <div className="login-error-alert" role="alert" style={{ justifyContent: 'center', marginBottom: '18px' }}>
            <i className="fa-solid fa-circle-exclamation" />
            <span>{authError || 'Demonstration mode session could not be established.'}</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={retryDemoSession}>
            <i className="fa-solid fa-rotate-right" /> Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return children;
}
