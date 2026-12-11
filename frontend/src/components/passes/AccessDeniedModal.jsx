import React from 'react';

export default function AccessDeniedModal({ message, onClose }) {
  if (!message) return null;

  return (
    <div id="access-denied-modal" className="modal active">
      <div className="modal-content denied-content">
        <div className="denied-icon">
          <i className="fa-solid fa-triangle-exclamation" />
        </div>
        <h2>ACCESS DENIED</h2>
        <p id="denied-message-text">{message}</p>
        <div className="modal-footer">
          <button type="button" className="btn btn-danger" onClick={onClose}>
            Acknowledge &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}
