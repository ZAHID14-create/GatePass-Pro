import React, { useCallback, useEffect, useState } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { gatePassApi } from '../services/api';
import AddBlockedModal from '../components/blocked/AddBlockedModal';
import RemoveBlockedModal from '../components/blocked/RemoveBlockedModal';

export default function BlockedVisitorsPage() {
  const { refreshDashboard, refreshTick, triggerGlobalRefresh } = useGatePass();

  const [blockedList, setBlockedList] = useState([]);
  const [exitedTodayList, setExitedTodayList] = useState([]);
  const [loadingBlocked, setLoadingBlocked] = useState(true);
  const [loadingExited, setLoadingExited] = useState(true);
  const [statusNotice, setStatusNotice] = useState(null);

  const [pendingAddVisitor, setPendingAddVisitor] = useState(null);
  const [pendingRemoveVisitor, setPendingRemoveVisitor] = useState(null);
  const [modalError, setModalError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const loadBlocked = useCallback(async () => {
    setLoadingBlocked(true);
    try {
      const data = await gatePassApi.getBlockedVisitors();
      setBlockedList(data || []);
    } catch (err) {
      setStatusNotice({ type: 'error', text: err.message || 'Failed to load blocked visitors.' });
    } finally {
      setLoadingBlocked(false);
    }
  }, []);

  const loadExitedToday = useCallback(async () => {
    setLoadingExited(true);
    try {
      const data = await gatePassApi.getTodayExitedVisitors();
      setExitedTodayList(data || []);
    } catch (err) {
      setStatusNotice({ type: 'error', text: err.message || "Failed to load today's exited visitors." });
    } finally {
      setLoadingExited(false);
    }
  }, []);

  const loadBoth = useCallback(async () => {
    await Promise.all([loadBlocked(), loadExitedToday()]);
  }, [loadBlocked, loadExitedToday]);

  useEffect(() => {
    loadBoth();
  }, [loadBoth, refreshTick]);

  const handleAddBlocked = async (reason) => {
    if (!pendingAddVisitor || isProcessing) return;
    setIsProcessing(true);
    setModalError('');
    try {
      await gatePassApi.addBlockedVisitor(pendingAddVisitor.passNumber, reason);
      setPendingAddVisitor(null);
      setStatusNotice({ type: 'success', text: 'Visitor successfully added to the blocked list.' });
      await loadBoth();
      refreshDashboard();
      triggerGlobalRefresh();
    } catch (err) {
      setModalError(err.message || 'Failed to add visitor to blocked list.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveBlocked = async () => {
    if (!pendingRemoveVisitor || isProcessing) return;
    setIsProcessing(true);
    setModalError('');
    try {
      await gatePassApi.removeBlockedVisitor(pendingRemoveVisitor.blockedId);
      setPendingRemoveVisitor(null);
      setStatusNotice({ type: 'success', text: 'Blocked visitor record removed successfully.' });
      await loadBoth();
      refreshDashboard();
      triggerGlobalRefresh();
    } catch (err) {
      setModalError(err.message || 'Failed to remove visitor from blocked list.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <section id="blocked-view" className="view-section active">
      {statusNotice && (
        <div
          className="alert"
          style={{
            backgroundColor: statusNotice.type === 'error' ? '#fef2f2' : '#f0fdf4',
            color: statusNotice.type === 'error' ? '#b91c1c' : '#15803d',
            border: `1px solid ${statusNotice.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            justifyContent: 'space-between'
          }}
        >
          <span>{statusNotice.text}</span>
          <button type="button" className="close-btn" onClick={() => setStatusNotice(null)} style={{ fontSize: '16px' }}>
            &times;
          </button>
        </div>
      )}

      {/* First Table: Blocked Visitors */}
      <div className="card card-blocked-top">
        <div className="card-header">
          <h3 style={{ margin: 0, color: '#b91c1c' }}>
            <i className="fa-solid fa-user-slash" style={{ color: '#ef4444', marginRight: '8px' }} /> Blocked Visitors
          </h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={loadBlocked} title="Refresh Blocked List">
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone Number</th>
                <th>ID Proof</th>
                <th>ID Proof Number</th>
                <th>Purpose</th>
                <th>Reason</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="blocked-visitors-tbody">
              {loadingBlocked ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Loading blocked visitors...
                  </td>
                </tr>
              ) : blockedList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    No blocked visitors found.
                  </td>
                </tr>
              ) : (
                blockedList.map((b) => (
                  <tr key={b.blockedId}>
                    <td>
                      <strong>{b.name || '-'}</strong>
                    </td>
                    <td>{b.phoneNumber || '-'}</td>
                    <td>{b.idProofType || '-'}</td>
                    <td>
                      <code>{b.idProofNumber || '-'}</code>
                    </td>
                    <td>
                      <span className="badge badge-primary">{b.purpose || '-'}</span>
                    </td>
                    <td>{b.reason || '-'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => {
                          setModalError('');
                          setPendingRemoveVisitor(b);
                        }}
                        title="Remove from Blocked List"
                      >
                        <i className="fa-solid fa-trash-can" /> Remove from Blocked List
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Second Table: Visitors List (Entered and Exited Today) */}
      <div className="card card-exited-bottom">
        <div className="card-header">
          <h3 style={{ margin: 0, color: '#1e40af' }}>
            <i className="fa-solid fa-users" style={{ color: '#2563eb', marginRight: '8px' }} /> Visitors List (Entered and Exited Today)
          </h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={loadExitedToday} title="Refresh Exited List">
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pass No.</th>
                <th>Visitor Name</th>
                <th>Phone Number</th>
                <th>ID Proof</th>
                <th>ID Proof Number</th>
                <th>Purpose</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="exited-today-visitors-tbody">
              {loadingExited ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Loading today&apos;s exited visitors...
                  </td>
                </tr>
              ) : exitedTodayList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    No visitors have entered and exited today.
                  </td>
                </tr>
              ) : (
                exitedTodayList.map((v) => (
                  <tr key={v.passNumber}>
                    <td>
                      <strong>{v.passNumber || '-'}</strong>
                    </td>
                    <td>{v.name || '-'}</td>
                    <td>{v.phoneNumber || '-'}</td>
                    <td>{v.idProofType || '-'}</td>
                    <td>
                      <code>{v.idProofNumber || '-'}</code>
                    </td>
                    <td>
                      <span className="badge badge-primary">{v.purpose || '-'}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setModalError('');
                          setPendingAddVisitor(v);
                        }}
                        title="Add to Blocked List"
                      >
                        <i className="fa-solid fa-user-slash" /> Add to Blocked List
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddBlockedModal
        visitor={pendingAddVisitor}
        isProcessing={isProcessing}
        errorMessage={modalError}
        onSubmit={handleAddBlocked}
        onCancel={() => {
          setModalError('');
          setPendingAddVisitor(null);
        }}
      />

      <RemoveBlockedModal
        visitor={pendingRemoveVisitor}
        isProcessing={isProcessing}
        errorMessage={modalError}
        onConfirm={handleRemoveBlocked}
        onCancel={() => {
          setModalError('');
          setPendingRemoveVisitor(null);
        }}
      />
    </section>
  );
}
