import React, { useCallback, useEffect, useState } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { gatePassApi } from '../services/api';
import ConfirmVisitorExitModal from '../components/exit/ConfirmVisitorExitModal';
import ExitPassModal from '../components/exit/ExitPassModal';

export default function RecordExitPage() {
  const { refreshDashboard, refreshTick, triggerGlobalRefresh } = useGatePass();

  const [activeVisitors, setActiveVisitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingVisitor, setPendingVisitor] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [exitResult, setExitResult] = useState(null);

  const loadActiveVisitors = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await gatePassApi.getVisitorsInside();
      setActiveVisitors(list || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load active visitors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActiveVisitors();
  }, [loadActiveVisitors, refreshTick]);

  const handleConfirmExit = async () => {
    if (!pendingVisitor || isProcessing) return;
    setIsProcessing(true);
    setErrorMsg('');
    try {
      const data = await gatePassApi.recordVisitorExit(pendingVisitor.passNumber);
      setPendingVisitor(null);
      await loadActiveVisitors();
      refreshDashboard();
      triggerGlobalRefresh();
      setExitResult(data);
    } catch (err) {
      setPendingVisitor(null);
      setErrorMsg(err.message || 'Failed to record visitor exit.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <section id="exit-view" className="view-section active">
      {errorMsg && (
        <div
          className="alert"
          style={{
            backgroundColor: '#fef2f2',
            color: '#b91c1c',
            border: '1px solid #fecaca',
            justifyContent: 'space-between'
          }}
        >
          <span>{errorMsg}</span>
          <button type="button" className="close-btn" onClick={() => setErrorMsg('')} style={{ fontSize: '16px' }}>
            &times;
          </button>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>
            <i className="fa-solid fa-person-walking-arrow-right" /> Currently Active Visitors Inside
          </h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={loadActiveVisitors}>
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pass Number</th>
                <th>Name</th>
                <th>Phone Number</th>
                <th>ID Proof</th>
                <th>ID Proof Number</th>
                <th>Purpose</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="active-visitors-inside-tbody">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center">
                    Loading active visitors...
                  </td>
                </tr>
              ) : activeVisitors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    No visitors currently inside.
                  </td>
                </tr>
              ) : (
                activeVisitors.map((v) => (
                  <tr key={v.passNumber}>
                    <td>
                      <strong>{v.passNumber}</strong>
                    </td>
                    <td>{v.name}</td>
                    <td>{v.phoneNumber}</td>
                    <td>{v.idProofType || '-'}</td>
                    <td>{v.idProofNumber || '-'}</td>
                    <td>{v.purpose}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setPendingVisitor(v)}
                      >
                        <i className="fa-solid fa-right-from-bracket" /> Exit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmVisitorExitModal
        visitor={pendingVisitor}
        isProcessing={isProcessing}
        onConfirm={handleConfirmExit}
        onCancel={() => setPendingVisitor(null)}
      />

      <ExitPassModal exitResult={exitResult} onClose={() => setExitResult(null)} />
    </section>
  );
}
