import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { gatePassApi } from '../services/api';
import EmployeeFormModal from '../components/employees/EmployeeFormModal';

export default function EmployeesPage() {
  const { triggerGlobalRefresh } = useGatePass();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [notice, setNotice] = useState(null);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const list = await gatePassApi.getEmployees();
      setEmployees(list || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load employees.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        (e.name || '').toLowerCase().includes(q) ||
        (e.designation || '').toLowerCase().includes(q) ||
        (e.department || '').toLowerCase().includes(q) ||
        (e.floor || '').toLowerCase().includes(q) ||
        (e.room || '').toLowerCase().includes(q)
    );
  }, [employees, searchTerm]);

  const handleSaveEmployee = async (payload) => {
    setIsSaving(true);
    setModalError('');
    try {
      if (editingEmployee) {
        await gatePassApi.updateEmployee(editingEmployee.employeeId, payload);
        setNotice({ type: 'success', text: `Employee #${editingEmployee.employeeId} updated.` });
      } else {
        await gatePassApi.createEmployee(payload);
        setNotice({ type: 'success', text: 'New host employee added.' });
      }
      setModalOpen(false);
      setEditingEmployee(null);
      await loadEmployees();
      triggerGlobalRefresh();
    } catch (err) {
      setModalError(err.message || 'Failed to save employee.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section id="employees-view" className="view-section active">
      {notice && (
        <div
          className="alert"
          style={{
            backgroundColor: notice.type === 'error' ? '#fef2f2' : '#f0fdf4',
            color: notice.type === 'error' ? '#b91c1c' : '#15803d',
            border: `1px solid ${notice.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            justifyContent: 'space-between'
          }}
        >
          <span>{notice.text}</span>
          <button type="button" className="close-btn" onClick={() => setNotice(null)} style={{ fontSize: '16px' }}>
            &times;
          </button>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>
            <i className="fa-solid fa-id-badge" /> Corporate Host Employees
          </h3>
          <div className="header-actions">
            <input
              type="text"
              className="form-control"
              placeholder="Filter employees..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '200px', padding: '6px 12px', fontSize: '13px' }}
            />
            <button type="button" className="btn btn-sm btn-outline" onClick={loadEmployees}>
              <i className="fa-solid fa-rotate" /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setModalError('');
                setEditingEmployee(null);
                setModalOpen(true);
              }}
            >
              <i className="fa-solid fa-plus" /> Add Employee
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Department</th>
                <th>Floor</th>
                <th>Room</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Loading employees...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    No employees found.
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.employeeId}>
                    <td>
                      <strong>#{emp.employeeId}</strong>
                    </td>
                    <td>{emp.name}</td>
                    <td>{emp.designation}</td>
                    <td>{emp.department}</td>
                    <td>{emp.floor}</td>
                    <td>{emp.room}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          setModalError('');
                          setEditingEmployee(emp);
                          setModalOpen(true);
                        }}
                      >
                        <i className="fa-solid fa-pen-to-square" /> Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <EmployeeFormModal
        isOpen={modalOpen}
        initialEmployee={editingEmployee}
        isSaving={isSaving}
        errorMessage={modalError}
        onSave={handleSaveEmployee}
        onCancel={() => {
          setModalError('');
          setModalOpen(false);
          setEditingEmployee(null);
        }}
      />
    </section>
  );
}
