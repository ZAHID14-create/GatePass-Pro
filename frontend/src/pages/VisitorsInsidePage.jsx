import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { gatePassApi } from '../services/api';
import { formatDateTime } from '../utils/formatters';

export default function VisitorsInsidePage() {
  const { refreshTick } = useGatePass();
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const loadInside = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await gatePassApi.getVisitorsInside();
      setVisitors(list || []);
    } catch (err) {
      setErrorMsg('Failed to load active visitors. Please click Refresh to try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInside();
  }, [loadInside, refreshTick]);

  const filteredVisitors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return visitors;
    return visitors.filter(
      (v) =>
        (v.name || '').toLowerCase().includes(q) ||
        (v.phoneNumber || '').toLowerCase().includes(q) ||
        (v.passNumber || '').toLowerCase().includes(q) ||
        (v.purpose || '').toLowerCase().includes(q) ||
        (v.floor || '').toLowerCase().includes(q) ||
        (v.room || '').toLowerCase().includes(q)
    );
  }, [visitors, searchTerm]);

  return (
    <section id="inside-view" className="view-section active">
      <div className="card">
        <div className="card-header">
          <h3>
            <i className="fa-solid fa-users" /> Visitors Currently Inside Building
          </h3>
          <div className="header-actions">
            <input
              type="text"
              className="form-control"
              placeholder="Search name, phone, pass..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '220px', padding: '6px 12px', fontSize: '13px' }}
            />
            <button type="button" className="btn btn-sm btn-outline" onClick={loadInside}>
              <i className="fa-solid fa-rotate" /> Refresh
            </button>
          </div>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone Number</th>
                <th>Entry Time</th>
                <th>Floor</th>
                <th>Room</th>
                <th>Pass Number</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody id="visitors-inside-strict-tbody">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    <i className="fa-solid fa-spinner fa-spin" /> Loading active visitors...
                  </td>
                </tr>
              ) : errorMsg ? (
                <tr>
                  <td colSpan={7} className="text-center text-danger" style={{ padding: '20px' }}>
                    <i className="fa-solid fa-circle-exclamation" /> {errorMsg}
                  </td>
                </tr>
              ) : filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted" style={{ padding: '24px 20px' }}>
                    <i
                      className="fa-solid fa-users"
                      style={{ fontSize: '24px', opacity: 0.3, marginBottom: '8px', display: 'block' }}
                    />
                    {searchTerm.trim()
                      ? 'No active visitors match your search.'
                      : 'No active visitors currently inside the premises.'}
                  </td>
                </tr>
              ) : (
                filteredVisitors.map((v) => (
                  <tr key={v.passNumber}>
                    <td>{v.name || '-'}</td>
                    <td>{v.phoneNumber || '-'}</td>
                    <td>{formatDateTime(v.entryDateTime)}</td>
                    <td>{v.floor || '-'}</td>
                    <td>{v.room || '-'}</td>
                    <td>
                      <strong>{v.passNumber || '-'}</strong>
                    </td>
                    <td>{v.purpose || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
