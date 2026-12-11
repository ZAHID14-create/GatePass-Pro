import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import ResetConfirmationModal from '../components/admin/ResetConfirmationModal';
import GatePassShellApp from '../App';
import { AuthenticationProvider } from '../context/AuthenticationContext';
import { gatePassApi } from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    gatePassApi: {
      ...actual.gatePassApi,
      getAuthMode: vi.fn(),
      createDemoSession: vi.fn(),
      getCurrentAdmin: vi.fn(),
      getDashboardStats: vi.fn(),
      getPurposes: vi.fn(),
      getPurposeMappings: vi.fn(),
      resetDemonstrationData: vi.fn()
    }
  };
});

describe('Direct Dashboard Entry & Simplified Reset Confirmation', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    gatePassApi.getAuthMode.mockResolvedValue({ success: true, demoMode: true });
    gatePassApi.getDashboardStats.mockResolvedValue({
      totalToday: 1,
      currentlyInside: 1,
      exitedToday: 0,
      totalBlocked: 0,
      recentVisitors: []
    });
    gatePassApi.getPurposes.mockResolvedValue(['Official Meeting']);
    gatePassApi.getPurposeMappings.mockResolvedValue({
      'Official Meeting': {
        name: 'Mohamed Zahidulla',
        desig: 'HR Manager',
        dept: 'Human Resources',
        loc: '1st Floor, Room 101',
        prefix: 'O'
      }
    });
  });

  it('opens directly to the Dashboard without rendering a login page or logout button', async () => {
    gatePassApi.createDemoSession.mockResolvedValueOnce({
      success: true,
      token: 'demo-jwt-token',
      admin: { id: '1', userId: 'admin', name: 'Security Administrator', role: 'ADMIN', isDemoSession: true }
    });

    window.history.pushState({}, '', '/dashboard');
    render(
      <React.StrictMode>
        <GatePassShellApp />
      </React.StrictMode>
    );

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Total Visitors Today')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Password/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Logout/i })).not.toBeInTheDocument();
    expect(gatePassApi.createDemoSession).toHaveBeenCalledTimes(1);
  });

  it('does not call createDemoSession when backend auth mode reports demoMode=false', async () => {
    gatePassApi.getAuthMode.mockResolvedValueOnce({ success: true, demoMode: false });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthenticationProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Dashboard Home</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthenticationProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/Demonstration mode is not enabled/i);
    expect(gatePassApi.createDemoSession).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Retry Connection/i })).toBeInTheDocument();
    expect(screen.queryByText('Dashboard Home')).not.toBeInTheDocument();
  });

  it('handles HTTP 429 cleanly without retry loops or redirecting to login', async () => {
    const rateErr = new Error('Too many demonstration session initialization attempts. Please wait a few minutes before trying again.');
    rateErr.status = 429;
    gatePassApi.createDemoSession.mockRejectedValueOnce(rateErr);

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthenticationProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Dashboard Home</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthenticationProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many demonstration session initialization attempts. Please wait a few minutes before trying again.'
    );
    expect(gatePassApi.createDemoSession).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Dashboard Home')).not.toBeInTheDocument();
  });

  it('renders simplified reset modal without username/password fields and handles Confirm & Reset, Cancel, and double-click prevention', async () => {
    gatePassApi.createDemoSession.mockResolvedValueOnce({
      success: true,
      token: 'demo-jwt-token',
      admin: { id: '1', userId: 'admin', name: 'Security Administrator', role: 'ADMIN', isDemoSession: true }
    });

    let resolveReset;
    gatePassApi.resetDemonstrationData.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveReset = resolve;
        })
    );

    window.history.pushState({}, '', '/dashboard');
    render(
      <React.StrictMode>
        <GatePassShellApp />
      </React.StrictMode>
    );

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();

    await userEvent.click(screen.getByTitle('Reset Application'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Are you sure you want to Reset?')).toBeInTheDocument();
    expect(within(dialog).queryByText(/Reset Demonstration Data/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Demonstration Data Reset/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/production data protection/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/User ID/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Password/i)).not.toBeInTheDocument();

    const modalButtons = within(dialog).getAllByRole('button');
    expect(modalButtons).toHaveLength(2);
    expect(modalButtons[0]).toHaveTextContent('Cancel');
    expect(modalButtons[1]).toHaveTextContent('Confirm & Reset');

    const confirmBtn = within(dialog).getByRole('button', { name: 'Confirm & Reset' });
    expect(confirmBtn).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(gatePassApi.resetDemonstrationData).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByTitle('Reset Application'));
    const activeDialog = await screen.findByRole('dialog');
    const resetBtn = within(activeDialog).getByRole('button', { name: 'Confirm & Reset' });
    await userEvent.dblClick(resetBtn);

    expect(resetBtn).toBeDisabled();
    expect(within(activeDialog).getByRole('status')).toHaveTextContent('Resetting...');
    await userEvent.click(resetBtn);
    expect(gatePassApi.resetDemonstrationData).toHaveBeenCalledTimes(1);
    expect(gatePassApi.resetDemonstrationData).toHaveBeenCalledWith(true);

    resolveReset({ success: true, message: 'System reset completed successfully.' });
    expect(await screen.findByText('System reset completed successfully.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('displays reset error clearly inside the modal when reset fails', async () => {
    const onConfirm = vi.fn();
    render(
      <ResetConfirmationModal
        isOpen
        isResetting={false}
        errorMessage="Reset blocked: production data protection is active."
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('Are you sure you want to Reset?')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Reset blocked: production data protection is active.');
    expect(screen.queryByLabelText(/User ID/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Password/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Confirm & Reset' })).toBeInTheDocument();
  });

  it('keeps the modal open and displays API rejection error when Confirm & Reset fails', async () => {
    gatePassApi.createDemoSession.mockResolvedValueOnce({
      success: true,
      token: 'demo-jwt-token',
      admin: { id: '1', userId: 'admin', name: 'Security Administrator', role: 'ADMIN', isDemoSession: true }
    });
    gatePassApi.resetDemonstrationData.mockRejectedValueOnce(new Error('Reset rejected on non-demo database.'));

    window.history.pushState({}, '', '/dashboard');
    render(<GatePassShellApp />);

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Reset Application'));

    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm & Reset' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Reset rejected on non-demo database.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
