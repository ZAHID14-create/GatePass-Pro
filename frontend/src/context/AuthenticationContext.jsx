import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  clearAuthToken,
  gatePassApi,
  getAuthToken,
  setAuthToken,
  setUnauthorizedHandler
} from '../services/api';

const AuthenticationContext = createContext(null);

export function AuthenticationProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [authError, setAuthError] = useState('');
  const pendingInitRef = useRef(null);
  const demoBlockedRef = useRef(false);

  const handleSessionCleared = useCallback(() => {
    clearAuthToken();
    setAdmin(null);
  }, []);

  const runSessionInitialization = useCallback(async ({ forceDemo = false } = {}) => {
    if (pendingInitRef.current) {
      return pendingInitRef.current;
    }

    const initPromise = (async () => {
      try {
        if (!forceDemo) {
          const token = getAuthToken();
          if (token) {
            try {
              const res = await gatePassApi.getCurrentAdmin();
              if (res && res.success && res.admin) {
                demoBlockedRef.current = false;
                setAdmin(res.admin);
                setAuthError('');
                return res.admin;
              }
            } catch (err) {
              if (err && (err.status === 429 || err.status >= 500)) {
                setAdmin(null);
                setAuthError(err.message || 'Unable to verify session due to server limit or availability.');
                return null;
              }
              clearAuthToken();
            }
          }
        }

        // Check backend mode before requesting a demo session to avoid unnecessary POST attempts
        const mode = await gatePassApi.getAuthMode();
        if (!mode || mode.demoMode !== true) {
          demoBlockedRef.current = true;
          clearAuthToken();
          setAdmin(null);
          setAuthError(
            'Demonstration mode is not enabled on the server. Set DEMO_MODE=true in backend configuration to enable direct Dashboard access.'
          );
          return null;
        }

        const res = await gatePassApi.createDemoSession();
        if (res && res.success && res.token && res.admin) {
          demoBlockedRef.current = false;
          setAuthToken(res.token);
          setAdmin(res.admin);
          setAuthError('');
          return res.admin;
        }

        throw new Error((res && res.message) || 'Failed to initialize demonstration session.');
      } catch (err) {
        clearAuthToken();
        setAdmin(null);
        if (err && (err.status === 401 || err.status === 403 || err.status === 429)) {
          demoBlockedRef.current = true;
        }
        const message =
          err && err.status === 429
            ? err.message || 'Too many session initialization requests. Please wait a moment and click Retry Connection.'
            : (err && err.message) || 'Demonstration mode is unavailable on this server.';
        setAuthError(message);
        return null;
      } finally {
        pendingInitRef.current = null;
      }
    })();

    pendingInitRef.current = initPromise;
    return initPromise;
  }, []);

  const initializeSession = useCallback(
    async ({ manualRetry = false } = {}) => {
      if (manualRetry) {
        demoBlockedRef.current = false;
      }
      setIsCheckingAuth(true);
      setAuthError('');
      await runSessionInitialization();
      setIsCheckingAuth(false);
    },
    [runSessionInitialization]
  );

  useEffect(() => {
    const handleUnauthorized = () => {
      handleSessionCleared();
      if (!demoBlockedRef.current) {
        runSessionInitialization({ forceDemo: true });
      }
    };
    setUnauthorizedHandler(handleUnauthorized);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionCleared, runSessionInitialization]);

  useEffect(() => {
    let active = true;
    const boot = async () => {
      setIsCheckingAuth(true);
      await runSessionInitialization();
      if (active) {
        setIsCheckingAuth(false);
      }
    };
    boot();
    return () => {
      active = false;
    };
  }, [runSessionInitialization]);

  const retryDemoSession = useCallback(() => {
    return initializeSession({ manualRetry: true });
  }, [initializeSession]);

  const login = useCallback(async (userId, password) => {
    const res = await gatePassApi.login(userId, password);
    if (res.success && res.token && res.admin) {
      demoBlockedRef.current = false;
      setAuthToken(res.token);
      setAdmin(res.admin);
      setAuthError('');
      return res.admin;
    }
    throw new Error(res.message || 'Authentication failed.');
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await gatePassApi.logout();
      }
    } catch {
      // Clear local session regardless of network state
    } finally {
      handleSessionCleared();
    }
  }, [handleSessionCleared]);

  return (
    <AuthenticationContext.Provider
      value={{
        admin,
        isAuthenticated: Boolean(admin),
        isCheckingAuth,
        authError,
        retryDemoSession,
        login,
        logout
      }}
    >
      {children}
    </AuthenticationContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthenticationContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthenticationProvider');
  }
  return ctx;
}
