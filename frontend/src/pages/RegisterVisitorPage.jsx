import React, { useMemo, useState } from 'react';
import { useGatePass } from '../context/GatePassContext';
import { gatePassApi } from '../services/api';
import { ID_PROOF_OPTIONS, validateIdProof } from '../utils/formatters';
import GatePassModal from '../components/passes/GatePassModal';
import AccessDeniedModal from '../components/passes/AccessDeniedModal';

export default function RegisterVisitorPage() {
  const { purposes, purposeMappings, refreshDashboard, triggerGlobalRefresh } = useGatePass();

  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [idProofType, setIdProofType] = useState('');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [purpose, setPurpose] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [generatedVisitor, setGeneratedVisitor] = useState(null);
  const [deniedMessage, setDeniedMessage] = useState('');

  const selectedIdMeta = useMemo(
    () => ID_PROOF_OPTIONS.find((opt) => opt.value === idProofType) || null,
    [idProofType]
  );

  const hostPreview = useMemo(() => {
    if (!purpose || !purposeMappings[purpose]) {
      return { name: '-', desig: '-', dept: '-', loc: '-' };
    }
    return purposeMappings[purpose];
  }, [purpose, purposeMappings]);

  const validateClient = () => {
    if (!name.trim()) return 'Visitor full name is required.';
    if (!/^[0-9]{10}$/.test(phoneNumber.trim())) {
      return 'Phone number must be exactly 10 digits.';
    }
    const idError = validateIdProof(idProofType, idProofNumber);
    if (idError) return idError;
    if (!purpose) return 'Please select a purpose of visit.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErr = validateClient();
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setFormError('');
    setIsSubmitting(true);
    try {
      const data = await gatePassApi.registerVisitor({
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
        idProofType,
        idProofNumber: idProofNumber.trim(),
        purpose
      });
      if (data.success && data.visitor) {
        setGeneratedVisitor(data.visitor);
        setName('');
        setPhoneNumber('');
        setIdProofType('');
        setIdProofNumber('');
        setPurpose('');
        refreshDashboard();
        triggerGlobalRefresh();
      }
    } catch (err) {
      if (err.accessDenied) {
        setDeniedMessage(err.message);
      } else {
        setFormError(err.message || 'Registration failed.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="register-view" className="view-section active">
      <div className="card form-container-card">
        <div className="card-header">
          <h3>
            <i className="fa-solid fa-user-plus" /> Register Visitor Entry
          </h3>
        </div>
        <div className="card-body">
          {formError && (
            <div
              className="alert"
              style={{
                backgroundColor: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                marginBottom: '18px'
              }}
            >
              <i className="fa-solid fa-circle-exclamation" />
              <span>{formError}</span>
            </div>
          )}

          <form id="single-registration-form" autoComplete="off" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="reg-name">Visitor Full Name *</label>
              <input
                type="text"
                id="reg-name"
                className="form-control"
                required
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter visitor full name"
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-phone">Phone Number (10 Digits) *</label>
              <input
                type="text"
                id="reg-phone"
                className="form-control"
                maxLength={10}
                required
                autoComplete="off"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="10-digit mobile number"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="reg-id-type">ID Proof Type *</label>
                <select
                  id="reg-id-type"
                  className="form-control"
                  required
                  value={idProofType}
                  onChange={(e) => setIdProofType(e.target.value)}
                >
                  <option value="">-- Select ID Proof --</option>
                  {ID_PROOF_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="reg-id-number">ID Proof Number *</label>
                <input
                  type="text"
                  id="reg-id-number"
                  className="form-control"
                  required
                  autoComplete="off"
                  value={idProofNumber}
                  onChange={(e) => setIdProofNumber(e.target.value)}
                  placeholder={selectedIdMeta ? selectedIdMeta.placeholder : 'Enter ID proof number'}
                />
                <small className="text-muted" id="id-format-hint">
                  {selectedIdMeta ? selectedIdMeta.hint : 'Select ID Proof Type for format requirements.'}
                </small>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reg-purpose">Purpose of Visit *</label>
              <select
                id="reg-purpose"
                className="form-control"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              >
                <option value="">-- Select Purpose of Visit --</option>
                {purposes.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="host-preview-box mb-3">
              <h4>
                <i className="fa-solid fa-user-tie" /> Automatically Assigned Host
              </h4>
              <div className="host-details-grid">
                <div>
                  <strong>Host:</strong> <span id="host-name">{hostPreview.name}</span>
                </div>
                <div>
                  <strong>Designation:</strong> <span id="host-desig">{hostPreview.desig}</span>
                </div>
                <div>
                  <strong>Department:</strong> <span id="host-dept">{hostPreview.dept}</span>
                </div>
                <div>
                  <strong>Location:</strong> <span id="host-loc">{hostPreview.loc}</span>
                </div>
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-success" disabled={isSubmitting}>
                <i className="fa-solid fa-check" />{' '}
                {isSubmitting ? 'Registering...' : 'Complete Registration & Generate Gate Pass'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <GatePassModal visitor={generatedVisitor} onClose={() => setGeneratedVisitor(null)} />
      <AccessDeniedModal message={deniedMessage} onClose={() => setDeniedMessage('')} />
    </section>
  );
}
