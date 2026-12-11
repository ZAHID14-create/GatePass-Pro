import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { gatePassApi } from '../services/api';
import { useAuth } from './AuthenticationContext';

const GatePassContext = createContext(null);

export const VIEW_TITLES = {
  dashboard: 'Dashboard',
  register: 'Register Visitor Entry',
  blocked: 'Manage Blocked Visitors',
  exit: 'Record Visitor Exit',
  inside: 'View Visitors Currently Inside',
  report: 'Generate Daily Visitor Report',
  employees: 'Employee Host Directory'
};

const VALID_VIEWS = new Set(Object.keys(VIEW_TITLES));

export function GatePassProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const pathSlug = location.pathname.replace(/^\/+/, '').split('/')[0];
  const activeView = VALID_VIEWS.has(pathSlug) ? pathSlug : 'dashboard';

  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('gatepass_sidebar_collapsed') === 'true'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isExitAppScreenVisible, setIsExitAppScreenVisible] = useState(false);

  const [dashboardStats, setDashboardStats] = useState({
    totalToday: 0,
    currentlyInside: 0,
    exitedToday: 0,
    totalBlocked: 0,
    recentVisitors: []
  });
  const [dashboardError, setDashboardError] = useState('');
  const [purposes, setPurposes] = useState([]);
  const [purposeMappings, setPurposeMappings] = useState({});
  const [refreshTick, setRefreshTick] = useState(0);

  const triggerGlobalRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (!isAuthenticated) return;
    setDashboardError('');
    try {
      const data = await gatePassApi.getDashboardStats();
      setDashboardStats(data);
    } catch (err) {
      setDashboardError(err.message || 'Failed to load dashboard statistics.');
    }
  }, [isAuthenticated]);

  const refreshPurposeMappings = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const mappings = await gatePassApi.getPurposeMappings();
      setPurposeMappings(mappings);
    } catch (err) {
      console.error('Failed to load purpose mappings:', err);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setPurposes([]);
      setPurposeMappings({});
      setDashboardError('');
      setIsExitAppScreenVisible(false);
      return;
    }
    refreshDashboard();
    gatePassApi.getPurposes().then(setPurposes).catch((err) => console.error('Failed to load purposes:', err));
  }, [isAuthenticated, refreshDashboard]);

  useEffect(() => {
    if (!isAuthenticated) return;
    refreshPurposeMappings();
  }, [isAuthenticated, refreshPurposeMappings, refreshTick]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('gatepass_sidebar_collapsed', String(next));
      return next;
    });
  }, []);

  const toggleMobileMenu = useCallback(() => {
    setMobileMenuOpen((prev) => !prev);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  const navigateTo = useCallback(
    (viewId) => {
      const target = VALID_VIEWS.has(viewId) ? viewId : 'dashboard';
      setMobileMenuOpen(false);
      navigate(`/${target}`);
      if (target === 'dashboard') {
        refreshDashboard();
      }
      if (target === 'register') {
        refreshPurposeMappings();
      }
    },
    [navigate, refreshDashboard, refreshPurposeMappings]
  );

  return (
    <GatePassContext.Provider
      value={{
        activeView,
        navigateTo,
        sidebarCollapsed,
        toggleSidebar,
        mobileMenuOpen,
        toggleMobileMenu,
        closeMobileMenu,
        isExitAppScreenVisible,
        setIsExitAppScreenVisible,
        dashboardStats,
        dashboardError,
        clearDashboardError: () => setDashboardError(''),
        refreshDashboard,
        purposes,
        purposeMappings,
        refreshTick,
        triggerGlobalRefresh
      }}
    >
      {children}
    </GatePassContext.Provider>
  );
}

export function useGatePass() {
  const ctx = useContext(GatePassContext);
  if (!ctx) {
    throw new Error('useGatePass must be used within a GatePassProvider');
  }
  return ctx;
}
