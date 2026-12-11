import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import BlockedVisitorsPage from '../pages/BlockedVisitorsPage';
import EmployeesPage from '../pages/EmployeesPage';
import DashboardPage from '../pages/DashboardPage';
import ExitPassModal from '../components/exit/ExitPassModal';
import { gatePassApi } from '../services/api';

let mockGatePassState = {
  dashboardStats: {
    totalToday: 3,
    currentlyInside: 1,
    exitedToday: 2,
    totalBlocked: 1,
    recentVisitors: [
      {
        passNumber: 'PASS-O001',
        name: 'Ravi Kumar',
        phoneNumber: '9876543210',
        purpose: 'Official Meeting',
        hostEmployee: 'Mohamed Zahidulla',
        entryDateTime: '2026-12-11T04:30:00.000Z',
        status: 'INSIDE'
      }
    ]
  },
  dashboardError: '',
  clearDashboardError: vi.fn(),
  refreshDashboard: vi.fn(),
  refreshTick: 0,
  triggerGlobalRefresh: vi.fn()
};

vi.mock('../context/GatePassContext', () => ({
  useGatePass: () => mockGatePassState
}));

vi.mock('../services/api', () => ({
  gatePassApi: {
    getBlockedVisitors: vi.fn(),
    getTodayExitedVisitors: vi.fn(),
    addBlockedVisitor: vi.fn(),
    removeBlockedVisitor: vi.fn(),
    getEmployees: vi.fn(),
    createEmployee: vi.fn(),
    updateEmployee: vi.fn(),
    downloadExitPassPdf: vi.fn()
  }
}));

describe('Dashboard, Blocked Visitors, Employees & Modal Error Feedback', () => {
  it('renders Dashboard KPI cards, recent visitor activity, and dashboard error banner', () => {
    const { rerender } = render(<DashboardPage />);
    expect(screen.getByText('Total Visitors Today')).toBeInTheDocument();
    expect(screen.getByText('PASS-O001')).toBeInTheDocument();
    expect(screen.getByText('Ravi Kumar')).toBeInTheDocument();

    mockGatePassState = {
      ...mockGatePassState,
      dashboardError: 'Unable to reach server for dashboard KPIs.'
    };
    rerender(<DashboardPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to reach server for dashboard KPIs.');
  });

  it('validates blocked visitor reason and displays server errors inside AddBlockedModal', async () => {
    gatePassApi.getBlockedVisitors.mockResolvedValueOnce([]);
    gatePassApi.getTodayExitedVisitors.mockResolvedValueOnce([
      {
        passNumber: 'PASS-O002',
        name: 'Suresh Nair',
        phoneNumber: '9123456789',
        idProofType: 'PAN Card',
        idProofNumber: 'ABCDE1234F',
        purpose: 'Official Meeting'
      }
    ]);
    gatePassApi.addBlockedVisitor.mockRejectedValueOnce(new Error('Visitor is already in the blocked list.'));

    render(<BlockedVisitorsPage />);
    const addBtn = await screen.findByRole('button', { name: /Add to Blocked List/i });
    await userEvent.click(addBtn);

    const modal = document.getElementById('add-to-blocked-modal');
    const submitModalBtn = within(modal).getByRole('button', { name: /Add to Blocked List/i });
    await userEvent.click(submitModalBtn);
    expect(await within(modal).findByRole('alert')).toHaveTextContent(/Reason is mandatory/i);

    await userEvent.type(within(modal).getByLabelText(/Reason/i), 'Security policy violation');
    await userEvent.click(submitModalBtn);

    expect(await within(modal).findByRole('alert')).toHaveTextContent('Visitor is already in the blocked list.');
  });

  it('validates EmployeeFormModal fields and displays save error inside modal', async () => {
    gatePassApi.getEmployees.mockResolvedValueOnce([
      {
        employeeId: 1,
        name: 'Mohamed Zahidulla',
        designation: 'HR Manager',
        department: 'Human Resources',
        floor: '1st Floor',
        room: '101'
      }
    ]);
    gatePassApi.createEmployee.mockRejectedValueOnce(new Error('Employee creation failed on server.'));

    render(<EmployeesPage />);
    await screen.findByText('Mohamed Zahidulla');

    await userEvent.click(screen.getByRole('button', { name: /Add Employee/i }));
    await userEvent.click(screen.getByRole('button', { name: /Save Employee/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/All employee fields are required/i);

    await userEvent.type(screen.getByPlaceholderText('Employee full name'), 'New Host');
    await userEvent.type(screen.getByPlaceholderText('e.g. Software Engineer'), 'QA Lead');
    await userEvent.type(screen.getByPlaceholderText('e.g. IT'), 'Quality');
    await userEvent.type(screen.getByPlaceholderText('e.g. 3rd Floor'), '2nd Floor');
    await userEvent.type(screen.getByPlaceholderText('e.g. 301'), '209');
    await userEvent.click(screen.getByRole('button', { name: /Save Employee/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Employee creation failed on server.');
  });

  it('displays PDF download failure inside ExitPassModal', async () => {
    gatePassApi.downloadExitPassPdf.mockRejectedValueOnce(new Error('Network timeout downloading exit PDF.'));

    render(
      <ExitPassModal
        exitResult={{
          duration: '1 hour 15 minutes',
          visitor: {
            passNumber: 'PASS-O001',
            name: 'Ravi Kumar',
            phoneNumber: '9876543210',
            idProofType: 'Aadhaar Card',
            idProofNumber: '123456789012',
            purpose: 'Official Meeting',
            hostEmployee: 'Mohamed Zahidulla',
            designation: 'HR Manager',
            department: 'Human Resources',
            floor: '1st Floor',
            room: '101',
            entryDateTime: '2026-12-11T04:30:00.000Z',
            exitDateTime: '2026-12-11T05:45:00.000Z'
          }
        }}
        onClose={vi.fn()}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /Download Exit Pass PDF/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Network timeout downloading exit PDF.');
    });
  });
});
