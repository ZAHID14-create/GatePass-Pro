import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import RegisterVisitorPage from '../pages/RegisterVisitorPage';
import { gatePassApi } from '../services/api';

const mockRefreshDashboard = vi.fn();
const mockTriggerGlobalRefresh = vi.fn();

const MOCK_PURPOSES = [
  'Official Meeting',
  'Project / Work Discussion',
  'Document Submission / Collection',
  'Delivery / Pickup',
  'Other'
];

const MOCK_MAPPINGS = {
  'Official Meeting': {
    name: 'Mohamed Zahidulla',
    desig: 'HR Manager',
    dept: 'Human Resources',
    loc: '1st Floor, Room 101'
  },
  'Project / Work Discussion': {
    name: 'Hemanth M / Joshua Jebaasir A',
    desig: 'Project Manager / Software Engineer',
    dept: 'Operations / IT',
    loc: '2nd Floor, Room 201 / 3rd Floor, Room 301'
  },
  'Document Submission / Collection': {
    name: 'B K Bhojraj',
    desig: 'Administrative Executive',
    dept: 'Administration',
    loc: 'Ground Floor, Room G02'
  },
  'Delivery / Pickup': {
    name: 'Mohammed Ali Farooq',
    desig: 'Store Manager',
    dept: 'Logistics',
    loc: 'Ground Floor, Room G03'
  },
  Other: {
    name: 'B K Bhojraj',
    desig: 'Administrative Executive',
    dept: 'Administration',
    loc: 'Ground Floor, Room G02'
  }
};

vi.mock('../context/GatePassContext', () => ({
  useGatePass: () => ({
    purposes: MOCK_PURPOSES,
    purposeMappings: MOCK_MAPPINGS,
    refreshDashboard: mockRefreshDashboard,
    triggerGlobalRefresh: mockTriggerGlobalRefresh
  })
}));

vi.mock('../services/api', () => ({
  gatePassApi: {
    registerVisitor: vi.fn(),
    downloadGatePassPdf: vi.fn()
  }
}));

describe('RegisterVisitorPage & ID Proof / Host Assignment', () => {
  it('displays automatically assigned host details when selecting visit purposes', async () => {
    render(
      <MemoryRouter>
        <RegisterVisitorPage />
      </MemoryRouter>
    );

    const purposeSelect = screen.getByLabelText(/Purpose of Visit/i);
    await userEvent.selectOptions(purposeSelect, 'Document Submission / Collection');
    expect(screen.getByText('B K Bhojraj')).toBeInTheDocument();
    expect(screen.getByText('Administrative Executive')).toBeInTheDocument();

    await userEvent.selectOptions(purposeSelect, 'Project / Work Discussion');
    expect(screen.getByText('Hemanth M / Joshua Jebaasir A')).toBeInTheDocument();
  });

  it('validates phone number and all structured ID proof formats before submitting', async () => {
    render(
      <MemoryRouter>
        <RegisterVisitorPage />
      </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText(/Visitor Full Name/i), 'Test Visitor');
    await userEvent.type(screen.getByLabelText(/Phone Number/i), '12345');
    await userEvent.selectOptions(screen.getByLabelText(/ID Proof Type/i), 'Aadhaar Card');
    await userEvent.type(screen.getByLabelText(/ID Proof Number/i), '123456789012');
    await userEvent.selectOptions(screen.getByLabelText(/Purpose of Visit/i), 'Official Meeting');
    await userEvent.click(screen.getByRole('button', { name: /Complete Registration/i }));

    expect(await screen.findByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument();
    expect(gatePassApi.registerVisitor).not.toHaveBeenCalled();

    // Fix phone, test invalid Passport ("12")
    const phoneInput = screen.getByLabelText(/Phone Number/i);
    await userEvent.clear(phoneInput);
    await userEvent.type(phoneInput, '9876543210');

    await userEvent.selectOptions(screen.getByLabelText(/ID Proof Type/i), 'Passport');
    const idInput = screen.getByLabelText(/ID Proof Number/i);
    await userEvent.clear(idInput);
    await userEvent.type(idInput, '12');
    await userEvent.click(screen.getByRole('button', { name: /Complete Registration/i }));
    expect(await screen.findByText(/Passport number must start with 1-2 letters/i)).toBeInTheDocument();

    // Test invalid Driving Licence
    await userEvent.selectOptions(screen.getByLabelText(/ID Proof Type/i), 'Driving Licence');
    await userEvent.clear(idInput);
    await userEvent.type(idInput, 'KA01');
    await userEvent.click(screen.getByRole('button', { name: /Complete Registration/i }));
    expect(await screen.findByText(/Driving Licence must follow a valid Indian licence format/i)).toBeInTheDocument();

    // Test invalid Voter ID
    await userEvent.selectOptions(screen.getByLabelText(/ID Proof Type/i), 'Voter ID Card');
    await userEvent.clear(idInput);
    await userEvent.type(idInput, '1234567890');
    await userEvent.click(screen.getByRole('button', { name: /Complete Registration/i }));
    expect(await screen.findByText(/Voter ID Card format must be 3 letters/i)).toBeInTheDocument();
  });

  it('registers valid visitor, opens GatePassModal, and shows PDF error inside modal if download fails', async () => {
    gatePassApi.registerVisitor.mockResolvedValueOnce({
      success: true,
      visitor: {
        passNumber: 'PASS-D001',
        name: 'Anita Rao',
        phoneNumber: '9876543210',
        idProofType: 'Passport',
        idProofNumber: 'P1234567',
        purpose: 'Document Submission / Collection',
        hostEmployee: 'B K Bhojraj',
        designation: 'Administrative Executive',
        department: 'Administration',
        floor: 'Ground Floor',
        room: 'G02',
        entryDateTime: '2026-12-11T05:00:00.000Z'
      }
    });
    gatePassApi.downloadGatePassPdf.mockRejectedValueOnce(new Error('PDF service unavailable'));

    render(
      <MemoryRouter>
        <RegisterVisitorPage />
      </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText(/Visitor Full Name/i), 'Anita Rao');
    await userEvent.type(screen.getByLabelText(/Phone Number/i), '9876543210');
    await userEvent.selectOptions(screen.getByLabelText(/ID Proof Type/i), 'Passport');
    await userEvent.type(screen.getByLabelText(/ID Proof Number/i), 'P1234567');
    await userEvent.selectOptions(screen.getByLabelText(/Purpose of Visit/i), 'Document Submission / Collection');
    await userEvent.click(screen.getByRole('button', { name: /Complete Registration/i }));

    expect(await screen.findByText('PASS-D001')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Download Gate Pass PDF/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('PDF service unavailable');
    });
  });
});
