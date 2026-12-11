import React, { useEffect, useState } from 'react';

export default function EmployeeFormModal({
  isOpen,
  initialEmployee,
  isSaving,
  errorMessage = '',
  onSave,
  onCancel
}) {
  const [form, setForm] = useState({
    name: '',
    designation: '',
    department: '',
    floor: '',
    room: ''
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialEmployee) {
      setForm({
        name: initialEmployee.name || '',
        designation: initialEmployee.designation || '',
        department: initialEmployee.department || '',
        floor: initialEmployee.floor || '',
        room: initialEmployee.room || ''
      });
    } else {
      setForm({ name: '', designation: '', department: '', floor: '', room: '' });
    }
    setError('');
  }, [initialEmployee, isOpen]);

  if (!isOpen) return null;

  const activeError = error || errorMessage;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.designation.trim() || !form.department.trim() || !form.floor.trim() || !form.room.trim()) {
      setError('All employee fields are required.');
      return;
    }
    setError('');
    onSave(form);
  };

  return (
    <div className="modal active">
      <div className="modal-content" style={{ maxWidth: '500px' }}>
        <div className="modal-header">
          <h3>
            <i className="fa-solid fa-user-tie" />{' '}
            {initialEmployee ? `Edit Employee #${initialEmployee.employeeId}` : 'Add Host Employee'}
          </h3>
          <button type="button" className="close-btn" onClick={onCancel}>
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            {activeError && (
              <div
                className="alert"
                role="alert"
                style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}
              >
                <i className="fa-solid fa-circle-exclamation" />
                <span>{activeError}</span>
              </div>
            )}
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Employee full name"
                required
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Designation *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="e.g. Software Engineer"
                  required
                />
              </div>
              <div className="form-group">
                <label>Department *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g. IT"
                  required
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Floor *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.floor}
                  onChange={(e) => setForm({ ...form, floor: e.target.value })}
                  placeholder="e.g. 3rd Floor"
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Room *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.room}
                  onChange={(e) => setForm({ ...form, room: e.target.value })}
                  placeholder="e.g. 301"
                  required
                />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
