import React from 'react';
import { useGatePass } from '../../context/GatePassContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'fa-solid fa-house', accent: 'text-primary' },
  { id: 'register', label: 'Register Visitor Entry', icon: 'fa-solid fa-user-plus' },
  { id: 'blocked', label: 'Manage Blocked Visitors', icon: 'fa-solid fa-user-slash' },
  { id: 'exit', label: 'Record Visitor Exit', icon: 'fa-solid fa-person-walking-arrow-right' },
  { id: 'inside', label: 'View Visitors Currently Inside', icon: 'fa-solid fa-users' },
  { id: 'report', label: 'Generate Daily Visitor Report', icon: 'fa-solid fa-file-lines' },
  { id: 'employees', label: 'Employee Directory', icon: 'fa-solid fa-id-badge' }
];

export default function Sidebar({ onOpenResetModal }) {
  const {
    activeView,
    navigateTo,
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    closeMobileMenu,
    setIsExitAppScreenVisible
  } = useGatePass();

  return (
    <aside
      className={`sidebar${sidebarCollapsed ? ' collapsed' : ''}${mobileMenuOpen ? ' mobile-open' : ''}`}
      id="sidebar"
    >
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <i className="fa-solid fa-id-card-clip logo-icon" />
          <h2 className="brand-text">GatePass Pro</h2>
        </div>
        <button
          type="button"
          id="sidebar-toggle"
          className="sidebar-toggle-btn"
          title="Toggle Navigation Sidebar"
          aria-label="Toggle Navigation Sidebar"
          onClick={() => {
            if (mobileMenuOpen) {
              closeMobileMenu();
            } else {
              toggleSidebar();
            }
          }}
        >
          <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`nav-item${isActive ? ' active' : ''}${item.accent ? ` ${item.accent}` : ''}`}
              data-tooltip={item.label}
              title={item.label}
              onClick={(e) => {
                e.preventDefault();
                navigateTo(item.id);
              }}
            >
              <i className={item.icon} />
              <span className="nav-text">{item.label}</span>
            </a>
          );
        })}

        <a
          href="#exit-app"
          className="nav-item text-danger"
          id="nav-exit-app"
          data-tooltip="Exit Application"
          title="Exit Application"
          onClick={(e) => {
            e.preventDefault();
            closeMobileMenu();
            setIsExitAppScreenVisible(true);
          }}
        >
          <i className="fa-solid fa-power-off" />
          <span className="nav-text">Exit Application</span>
        </a>
      </nav>

      <div className="sidebar-admin-section">
        <div className="sidebar-admin-divider" />
        <a
          href="#reset-demo"
          className="nav-item nav-item-reset"
          id="nav-reset-demo"
          data-tooltip="Reset Application"
          title="Reset Application"
          onClick={(e) => {
            e.preventDefault();
            closeMobileMenu();
            onOpenResetModal();
          }}
        >
          <i className="fa-solid fa-arrow-rotate-left" />
          <span className="nav-text">Reset Application</span>
        </a>
      </div>

      <div className="sidebar-footer">
        <p className="footer-text">GatePass v2.0 Web</p>
        <p className="footer-subtext text-muted">Enterprise Security</p>
      </div>
    </aside>
  );
}
