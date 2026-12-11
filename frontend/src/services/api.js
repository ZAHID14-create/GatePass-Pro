function resolveApiBase() {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) {
    return '/api';
  }
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const API_BASE = resolveApiBase();
const TOKEN_KEY = 'gatepass_auth_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !options.skipAuthRedirect && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }
    const err = new Error(data.message || data.error || 'Request failed');
    err.status = res.status;
    err.accessDenied = Boolean(data.accessDenied);
    err.data = data;
    throw err;
  }
  return data;
}

async function downloadProtectedPdf(path, fallbackFilename) {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!res.ok) {
    if (res.status === 401 && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }
    throw new Error('Failed to download PDF document.');
  }
  const blob = await res.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export const gatePassApi = {
  getAuthMode: () => request('/auth/mode', { skipAuthRedirect: true }),
  createDemoSession: () => {
    const demoKey = (import.meta.env.VITE_DEMO_ACCESS_KEY || '').trim();
    return request('/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: demoKey ? { 'x-demo-key': demoKey } : {},
      skipAuthRedirect: true
    });
  },
  login: (userId, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userId, password }),
      skipAuthRedirect: true
    }),
  getCurrentAdmin: () => request('/auth/me', { skipAuthRedirect: true }),
  logout: () => request('/auth/logout', { method: 'POST', body: JSON.stringify({}), skipAuthRedirect: true }),

  getPurposes: () => request('/purposes'),
  getPurposeMappings: () => request('/purposes/mappings'),
  getDashboardStats: () => request('/dashboard/stats'),
  registerVisitor: (payload) =>
    request('/visitor/register', { method: 'POST', body: JSON.stringify(payload) }),
  getVisitors: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/visitors${qs ? `?${qs}` : ''}`);
  },
  getVisitorsInside: () => request('/visitors/inside'),
  getTodayExitedVisitors: () => request('/visitors/exited-today'),
  recordVisitorExit: (passNumber) =>
    request('/visitor/exit', { method: 'POST', body: JSON.stringify({ passNumber }) }),
  getBlockedVisitors: () => request('/blocked'),
  addBlockedVisitor: (passNumber, reason) =>
    request('/blocked/add', { method: 'POST', body: JSON.stringify({ passNumber, reason }) }),
  removeBlockedVisitor: (id) =>
    request(`/blocked/remove/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getDailyReport: (date) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return request(`/reports/daily${qs}`);
  },
  getEmployees: () => request('/employees'),
  createEmployee: (payload) =>
    request('/employees', { method: 'POST', body: JSON.stringify(payload) }),
  updateEmployee: (employeeId, payload) =>
    request(`/employees/${encodeURIComponent(employeeId)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  resetDemonstrationData: (confirmed = true) =>
    request('/admin/reset-demonstration-data', {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
      skipAuthRedirect: true
    }),

  downloadGatePassPdf: (passNumber) =>
    downloadProtectedPdf(`/visitor/pdf/${encodeURIComponent(passNumber)}`, `${passNumber}.pdf`),
  downloadExitPassPdf: (passNumber) =>
    downloadProtectedPdf(`/visitor/exit-pdf/${encodeURIComponent(passNumber)}`, `${passNumber}-EXIT.pdf`),
  downloadDailyReportPdf: (date) =>
    downloadProtectedPdf(
      `/reports/daily/pdf${date ? `?date=${encodeURIComponent(date)}` : ''}`,
      `GatePass-Daily-Report-${date || 'today'}.pdf`
    )
};
