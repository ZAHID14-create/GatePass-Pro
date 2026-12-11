import React, { useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthenticationProvider, useAuth } from './context/AuthenticationContext';
import { GatePassProvider, VIEW_TITLES, useGatePass } from './context/GatePassContext';
import { useClock } from './hooks/useClock';
import { gatePassApi } from './services/api';
import ProtectedRoute from './components/auth/ProtectedRoute';
import Sidebar from './components/common/Sidebar';
import ResetConfirmationModal from './components/admin/ResetConfirmationModal';
import ExitApplicationScreen from './components/exit/ExitApplicationScreen';
import DashboardPage from './pages/DashboardPage';
import RegisterVisitorPage from './pages/RegisterVisitorPage';
import BlockedVisitorsPage from './pages/BlockedVisitorsPage';
import RecordExitPage from './pages/RecordExitPage';
import VisitorsInsidePage from './pages/VisitorsInsidePage';
import ReportsPage from './pages/ReportsPage';
import EmployeesPage from './pages/EmployeesPage';

function GatePassShell() {
  const { admin } = useAuth();
  const {
    activeView,
    navigateTo,
    isExitAppScreenVisible,
    setIsExitAppScreenVisible,
    mobileMenuOpen,
    toggleMobileMenu,
    closeMobileMenu,
    refreshDashboard,
    triggerGlobalRefresh
  } = useGatePass();

  const currentDateTime = useClock();
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetErrorMsg, setResetErrorMsg] = useState('');
  const [bannerMessage, setBannerMessage] = useState(null);
  const resetInFlightRef = useRef(false);

  const handleConfirmReset = async ({ confirmed }) => {
    if (resetInFlightRef.current || isResetting) return;
    resetInFlightRef.current = true;
    setIsResetting(true);
    setResetErrorMsg('');
    setBannerMessage(null);
    try {
      await gatePassApi.resetDemonstrationData(confirmed);
      setResetModalOpen(false);
      await refreshDashboard();
      triggerGlobalRefresh();
      navigateTo('dashboard');
      setBannerMessage({
        type: 'success',
        text: 'System reset completed successfully.'
      });
    } catch (err) {
      setResetErrorMsg(err.message || 'Failed to reset demonstration data.');
    } finally {
      resetInFlightRef.current = false;
      setIsResetting(false);
    }
  };

  if (isExitAppScreenVisible) {
    return (
      <ExitApplicationScreen
        onBack={() => {
          setIsExitAppScreenVisible(false);
          navigateTo('dashboard');
        }}
      />
    );
  }

  return (
    <div className="app-container">
      <div
        className={`sidebar-backdrop${mobileMenuOpen ? ' active' : ''}`}
        onClick={closeMobileMenu}
        aria-hidden="true"
      />
      <Sidebar
        onOpenResetModal={() => {
          setResetErrorMsg('');
          setBannerMessage(null);
          setResetModalOpen(true);
        }}
      />

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              id="mobile-menu-toggle"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={toggleMobileMenu}
            >
              <i className="fa-solid fa-bars" />
            </button>
            <div className="topbar-title">
              <h1 id="view-title">{VIEW_TITLES[activeView] || 'Dashboard'}</h1>
              <span id="current-datetime" className="text-muted">
                {currentDateTime}
              </span>
            </div>
          </div>
          <div className="topbar-user">
            <div className="avatar">
              <i className="fa-solid fa-shield-halved" />
            </div>
            <span id="topbar-admin-name">{admin ? admin.userId : 'Admin'}</span>
          </div>
        </header>

        <div className="content-body">
          {bannerMessage && (
            <div
              className="alert"
              style={{
                backgroundColor: bannerMessage.type === 'error' ? '#fef2f2' : '#f0fdf4',
                color: bannerMessage.type === 'error' ? '#b91c1c' : '#15803d',
                border: `1px solid ${bannerMessage.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
                justifyContent: 'space-between'
              }}
            >
              <span>{bannerMessage.text}</span>
              <button
                type="button"
                className="close-btn"
                onClick={() => setBannerMessage(null)}
                style={{ fontSize: '16px' }}
              >
                &times;
              </button>
            </div>
          )}

          {activeView === 'dashboard' && <DashboardPage />}
          {activeView === 'register' && <RegisterVisitorPage />}
          {activeView === 'blocked' && <BlockedVisitorsPage />}
          {activeView === 'exit' && <RecordExitPage />}
          {activeView === 'inside' && <VisitorsInsidePage />}
          {activeView === 'report' && <ReportsPage />}
          {activeView === 'employees' && <EmployeesPage />}
        </div>
      </main>

      <ResetConfirmationModal
        isOpen={resetModalOpen}
        isResetting={isResetting}
        errorMessage={resetErrorMsg}
        onConfirm={handleConfirmReset}
        onCancel={() => {
          setResetModalOpen(false);
          setResetErrorMsg('');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthenticationProvider>
        <GatePassProvider>
          <Routes>
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route
              path="/register"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route
              path="/blocked"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route
              path="/exit"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inside"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route
              path="/report"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employees"
              element={
                <ProtectedRoute>
                  <GatePassShell />
                </ProtectedRoute>
              }
            />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </GatePassProvider>
      </AuthenticationProvider>
    </BrowserRouter>
  );
}
