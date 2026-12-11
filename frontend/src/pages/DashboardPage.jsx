import React, { useEffect } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { formatDateTime } from '../utils/formatters';

export default function DashboardPage() {
  const { dashboardStats, dashboardError, clearDashboardError, refreshDashboard, refreshTick } =
    useGatePass();

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard, refreshTick]);

  const { totalToday, currentlyInside, exitedToday, totalBlocked, recentVisitors } = dashboardStats;

  return (
    <section id="dashboard-view" className="view-section active">
      {dashboardError && (
        <div
          className="alert"
          role="alert"
          style={{
            backgroundColor: '#fef2f2',
            color: '#b91c1c',
            border: '1px solid #fecaca',
            justifyContent: 'space-between'
          }}
        >
          <span>
            <i className="fa-solid fa-circle-exclamation" style={{ marginRight: '8px' }} />
            {dashboardError}
          </span>
          <button
            type="button"
            className="close-btn"
            onClick={clearDashboardError}
            style={{ fontSize: '16px' }}
          >
            &times;
          </button>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon bg-blue">
            <i className="fa-solid fa-users-viewfinder" />
          </div>
          <div className="stat-info">
            <h3>Total Visitors Today</h3>
            <p id="stat-total-today">{totalToday}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-green">
            <i className="fa-solid fa-user-check" />
          </div>
          <div className="stat-info">
            <h3>Currently Inside</h3>
            <p id="stat-currently-inside">{currentlyInside}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-purple">
            <i className="fa-solid fa-person-walking-dashed-line-arrow-right" />
          </div>
          <div className="stat-info">
            <h3>Visitors Exited Today</h3>
            <p id="stat-exited-today">{exitedToday}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-red">
            <i className="fa-solid fa-ban" />
          </div>
          <div className="stat-info">
            <h3>Total Blocked Visitors</h3>
            <p id="stat-total-blocked">{totalBlocked}</p>
          </div>
        </div>
      </div>

      <div className="card mt-4">
        <div className="card-header">
          <h3>
            <i className="fa-solid fa-clock-rotate-left" /> Recent Visitor Activity
          </h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={refreshDashboard}>
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pass No</th>
                <th>Visitor Name</th>
                <th>Phone</th>
                <th>Purpose</th>
                <th>Host Employee</th>
                <th>Entry Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="recent-visitors-tbody">
              {!recentVisitors || recentVisitors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    No visitors registered today.
                  </td>
                </tr>
              ) : (
                recentVisitors.map((v) => (
                  <tr key={v.passNumber}>
                    <td>
                      <strong>{v.passNumber}</strong>
                    </td>
                    <td>{v.name}</td>
                    <td>{v.phoneNumber}</td>
                    <td>{v.purpose}</td>
                    <td>{v.hostEmployee}</td>
                    <td>{formatDateTime(v.entryDateTime)}</td>
                    <td>
                      <span className={`badge ${v.status === 'INSIDE' ? 'badge-inside' : 'badge-exited'}`}>
                        {v.status}
                      </span>
                    </td>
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
