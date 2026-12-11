import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthenticationContext';

export default function LoginPage() {
  const { isAuthenticated, isCheckingAuth, login } = useAuth();
  const navigate = useNavigate();

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isCheckingAuth) {
    return (
      <div className="login-page-container">
        <div className="login-card" style={{ textAlign: 'center', padding: '40px 32px' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '28px', color: 'var(--primary-blue)' }} />
          <p style={{ marginTop: '14px', color: '#475569', fontWeight: 500 }}>Loading GatePass Pro...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanUserId = userId.trim();
    if (!cleanUserId) {
      setErrorMsg('Please enter your Administrator User ID.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your Administrator Password.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);
    try {
      await login(cleanUserId, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Invalid User ID or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page-container" id="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo-badge">
            <i className="fa-solid fa-shield-halved" />
          </div>
          <h1 className="login-title">GatePass Pro</h1>
          <p className="login-subtitle">Visitor Access and Security Management System</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {errorMsg && (
            <div className="login-error-alert" role="alert" id="login-error-alert">
              <i className="fa-solid fa-circle-exclamation" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="login-user-id">User ID *</label>
            <div className="login-input-wrapper">
              <i className="fa-solid fa-user-shield login-input-icon" />
              <input
                type="text"
                id="login-user-id"
                className="form-control login-input"
                placeholder="Enter administrator User ID"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                autoComplete="username"
                autoFocus
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password *</label>
            <div className="login-input-wrapper">
              <i className="fa-solid fa-lock login-input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                id="login-password"
                className="form-control login-input login-password-input"
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                id="btn-toggle-login-password"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
              </button>
            </div>
          </div>

          <button type="submit" id="btn-login-submit" className="btn btn-primary login-submit-btn" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <i className="fa-solid fa-spinner fa-spin" /> Signing In...
              </>
            ) : (
              <>
                <i className="fa-solid fa-right-to-bracket" /> Login
              </>
            )}
          </button>
        </form>

        <div className="login-footer">
          <i className="fa-solid fa-lock" /> Authorized Security Desk Administrators Only
        </div>
      </div>
    </div>
  );
}
