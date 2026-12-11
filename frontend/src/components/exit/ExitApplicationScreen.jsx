import React, { useEffect, useState } from 'react';

export default function ExitApplicationScreen({ onBack }) {
  const [secondsLeft, setSecondsLeft] = useState(10);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    setSecondsLeft(10);
    setIsExpired(false);

    const intervalId = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(intervalId);
          setIsExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(intervalId);
  }, []);

  const handleBackClick = () => {
    if (isExpired || secondsLeft <= 0) return;
    onBack();
  };

  return (
    <div id="exit-app-screen" className="exit-app-screen" role="region" aria-label="Application Exit Screen">
      <button
        type="button"
        id="btn-back-to-gatepass"
        className={`exit-back-btn${isExpired ? ' disabled' : ''}`}
        disabled={isExpired}
        aria-disabled={isExpired ? 'true' : undefined}
        onClick={handleBackClick}
      >
        ← Back to GatePass Pro
      </button>

      <div className="exit-app-center">
        <div className="exit-app-card">
          <div className="exit-shield-icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52" fill="none">
              <path
                d="M32 6L10 15V31C10 45.5 19.4 58.2 32 62C44.6 58.2 54 45.5 54 31V15L32 6Z"
                fill="#dbeafe"
                stroke="#2563eb"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M22.5 32.5L29 39L42 25.5"
                stroke="#2563eb"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="exit-heading">Thank You!</h1>
          <p className="exit-main-message">Thank you for using GatePass Pro</p>
          <p className="exit-supporting-message">Your application session has ended successfully.</p>

          <div id="exit-countdown-box" className="exit-countdown-box">
            <div id="exit-countdown-badge" className="exit-countdown-badge">
              {secondsLeft}
            </div>
            <p id="exit-countdown-text" className="exit-countdown-text">
              This page will close in <span id="exit-countdown-seconds">{secondsLeft}</span>{' '}
              {secondsLeft === 1 ? 'second' : 'seconds'}.
            </p>
          </div>
        </div>
      </div>

      <footer className="exit-app-footer">GatePass Pro · Visitor Management System</footer>
    </div>
  );
}
