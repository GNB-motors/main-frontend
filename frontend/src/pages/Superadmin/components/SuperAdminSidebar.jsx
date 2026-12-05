import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Grid,
  UserPlus,
  LogOut,
  ToggleRight,
  KeyRound,
  ShieldCheck,
  ScrollText,
  Database,
  Network,
  Satellite,
  MessageSquareWarning,
  GraduationCap,
  Activity,
} from 'lucide-react';
import UkoLogo from '../../../assets/uko-logo.png';
import { clearSession } from '../../../utils/session';
import SupportTicketsNavLink from './supportTickets/SupportTicketsNavLink';
import EnquiriesNavLink from './enquiries/EnquiriesNavLink';
import ReportsApprovalNavLink from './reportsApproval/ReportsApprovalNavLink';
import './SuperAdminSidebar.css';

const SuperAdminSidebar = ({ setSidebarOpen }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    // Clear all auth data
    clearSession();
    navigate('/login');
  };

  const closeSidebarOnMobile = () => {
    if (window.innerWidth <= 992) {
      setSidebarOpen(false);
    }
  };

  return (
    <aside className="superadmin-sidebar">
      <div className="superadmin-sidebar-content">
        <div className="superadmin-sidebar-header">
          <img src={UkoLogo} alt="Uko Logo" className="superadmin-logo-img" />
          <h1 className="superadmin-logo-text">FleetPro Admin</h1>
        </div>

        <nav className="superadmin-sidebar-nav">
          <NavLink
            to="/superadmin"
            end
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <Grid size={20} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/superadmin/add-user"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <UserPlus size={20} />
            <span>Add New User</span>
          </NavLink>

          <NavLink
            to="/superadmin/feature-flags"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <ToggleRight size={20} />
            <span>Feature Flags</span>
          </NavLink>

          <NavLink
            to="/superadmin/usage"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <Activity size={20} />
            <span>App usage</span>
          </NavLink>

          <NavLink
            to="/superadmin/learning"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <GraduationCap size={20} />
            <span>Learning &amp; Audit</span>
          </NavLink>

          <NavLink
            to="/superadmin/rbac/permissions"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <KeyRound size={20} />
            <span>Permissions</span>
          </NavLink>

          <NavLink
            to="/superadmin/rbac/roles"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <ShieldCheck size={20} />
            <span>Roles &amp; Permissions</span>
          </NavLink>

          <NavLink
            to="/superadmin/lemu"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <ScrollText size={20} />
            <span>LEMU Logs</span>
          </NavLink>

          <NavLink
            to="/superadmin/graph"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <Network size={20} />
            <span>Graph</span>
          </NavLink>

          <NavLink
            to="/superadmin/warehouse"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <Database size={20} />
            <span>Data Warehouse</span>
          </NavLink>

          <NavLink
            to="/superadmin/whatsapp-audit"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <MessageSquareWarning size={20} />
            <span>WhatsApp Audit</span>
          </NavLink>

          <NavLink
            to="/superadmin/fleetedge-health"
            className="superadmin-nav-link"
            onClick={closeSidebarOnMobile}
          >
            <Satellite size={20} />
            <span>Fleet Data Health</span>
          </NavLink>

          <SupportTicketsNavLink onNavigate={closeSidebarOnMobile} />
          <EnquiriesNavLink onNavigate={closeSidebarOnMobile} />
          <ReportsApprovalNavLink onNavigate={closeSidebarOnMobile} />
        </nav>
      </div>

      <div className="superadmin-sidebar-footer">
        <button className="superadmin-nav-link superadmin-logout-btn" onClick={handleLogout}>
          <LogOut size={20} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default SuperAdminSidebar;
