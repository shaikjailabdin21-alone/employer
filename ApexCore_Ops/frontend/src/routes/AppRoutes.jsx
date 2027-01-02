import { Routes, Route, Navigate } from 'react-router-dom';
import AuthenticatedRoute from './AuthenticatedRoute';
import RoleBasedRoute from './RoleBasedRoute';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../utils/formatters';
import Loader from '../components/common/Loader';

import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import ChangePassword from '../pages/auth/ChangePassword';

import CEODashboard from '../pages/ceo/CEODashboard';
import LeadershipPage from '../pages/ceo/LeadershipPage';
import COODashboard from '../pages/coo/COODashboard';
import DesignerDashboard from '../pages/designer/DesignerDashboard';
import DeveloperDashboard from '../pages/developer/DeveloperDashboard';
import SupportDashboard from '../pages/support/SupportDashboard';

import AdminLogin from '../pages/admin/AdminLogin';
import AdminDashboard from '../pages/admin/AdminDashboard';
import UserManagement from '../pages/admin/UserManagement';
import EmployeeManagement from '../pages/admin/EmployeeManagement';
import EmployeeRequests from '../pages/admin/EmployeeRequests';
import Departments from '../pages/admin/Departments';
import Teams from '../pages/admin/Teams';
import Projects from '../pages/admin/Projects';
import Tests from '../pages/admin/Tests';
import Results from '../pages/admin/Results';
import Policies from '../pages/admin/Policies';
import Requests from '../pages/admin/Requests';
import Feedback from '../pages/admin/Feedback';
import SecuritySettings from '../pages/admin/SecuritySettings';
import AuditHistory from '../pages/admin/AuditHistory';
import BackupRecovery from '../pages/admin/BackupRecovery';
import CertificatesDirectory from '../pages/admin/CertificatesDirectory';
import ReportsPage from '../pages/admin/ReportsPage';
import PeopleHub from '../pages/admin/PeopleHub';
import OrganizationHub from '../pages/admin/OrganizationHub';
import AssessmentHub from '../pages/admin/AssessmentHub';
import SupportHub from '../pages/admin/SupportHub';
import SecurityAuditHub from '../pages/admin/SecurityAuditHub';

import HRDashboard from '../pages/hr/HRDashboard';
import TeamLeaderDashboard from '../pages/teamleader/TeamLeaderDashboard';

import EmployeeDashboard from '../pages/employee/EmployeeDashboard';
import MyProjects from '../pages/employee/MyProjects';
import MyResults from '../pages/employee/MyResults';
import MyRequests from '../pages/employee/MyRequests';
import MyFeedback from '../pages/employee/MyFeedback';
import MyPolicies from '../pages/employee/MyPolicies';

import Profile from '../pages/shared/Profile';
import Notifications from '../pages/shared/Notifications';
import AttendancePage from '../pages/shared/AttendancePage';
import TasksPage from '../pages/shared/TasksPage';

function RootRedirect() {
  const { user, isAuthenticated, mustChangePassword, loading } = useAuth();
  if (loading) return <Loader label="Checking session..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (mustChangePassword) return <Navigate to="/change-password" replace />;
  return <Navigate to={user?.homeRoute || getHomeRouteForRole(user?.role)} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin" element={<AdminLogin />} />

      {/* First-login mandatory password change route */}
      <Route element={<AuthenticatedRoute allowTempPassword />}>
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      {/* Authenticated Shell */}
      <Route element={<AuthenticatedRoute />}>
        <Route element={<DashboardLayout />}>
          {/* Shared self-service pages across all authenticated roles */}
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/my-attendance" element={<AttendancePage mode="self" />} />
          <Route path="/my-tasks" element={<TasksPage mode="self" />} />
          <Route path="/account-security" element={<Navigate to="/profile?tab=security" replace />} />

          {/* Self-service workspace pages (backend strictly scopes to req.user) */}
          <Route path="/employee/projects" element={<MyProjects />} />
          <Route path="/employee/results" element={<MyResults />} />
          <Route path="/employee/policies" element={<MyPolicies />} />
          <Route path="/employee/requests" element={<MyRequests />} />
          <Route path="/employee/feedback" element={<MyFeedback />} />

          {/* Individual Role-Specific Dashboards (auto-redirected on login) */}
          <Route element={<RoleBasedRoute allowedRoles={['ceo']} requiredPermissions={['dashboard:ceo']} />}>
            <Route path="/ceo/dashboard" element={<CEODashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['coo']} requiredPermissions={['dashboard:coo']} />}>
            <Route path="/coo/dashboard" element={<COODashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['designer']} requiredPermissions={['dashboard:designer']} />}>
            <Route path="/designer/dashboard" element={<DesignerDashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['developer']} requiredPermissions={['dashboard:developer']} />}>
            <Route path="/developer/dashboard" element={<DeveloperDashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['employee']} requiredPermissions={['dashboard:employee']} />}>
            <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['support_staff']} requiredPermissions={['dashboard:support']} />}>
            <Route path="/support/dashboard" element={<SupportDashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['hr']} requiredPermissions={['dashboard:hr']} />}>
            <Route path="/hr/dashboard" element={<HRDashboard />} />
          </Route>
          <Route element={<RoleBasedRoute allowedRoles={['team_leader']} requiredPermissions={['dashboard:team_leader']} />}>
            <Route path="/team-leader/dashboard" element={<TeamLeaderDashboard />} />
          </Route>

          {/* Leadership directory (CEO, COO, Admin) */}
          <Route element={<RoleBasedRoute allowedRoles={['ceo', 'coo', 'admin']} requiredPermissions={['leadership:read']} />}>
            <Route path="/ceo/leadership" element={<LeadershipPage />} />
          </Route>

          {/* Company-wide read/operations views (writes strictly enforced by backend permissions) */}
          <Route element={<RoleBasedRoute allowedRoles={['admin', 'ceo', 'coo', 'hr']} requiredPermissions={['employees:read']} />}>
            <Route path="/admin/employees" element={<EmployeeManagement />} />
            <Route path="/admin/departments" element={<Departments />} />
            <Route path="/admin/teams" element={<Teams />} />
            <Route path="/admin/projects" element={<Projects />} />
            <Route path="/admin/tests" element={<Tests />} />
            <Route path="/admin/attendance" element={<AttendancePage mode="manage" />} />
            <Route path="/admin/certificates" element={<CertificatesDirectory />} />
            <Route path="/admin/people" element={<PeopleHub />} />
            <Route path="/admin/organization" element={<OrganizationHub />} />
          </Route>

          {/* Task monitoring & assignment (Admin, COO, CEO — CEO is read-only) */}
          <Route element={<RoleBasedRoute allowedRoles={['admin', 'coo', 'ceo']} requiredPermissions={['tasks:read_all']} />}>
            <Route path="/admin/tasks" element={<TasksPage mode="manage" />} />
            <Route path="/admin/reports" element={<ReportsPage />} />
          </Route>

          {/* Marks & Results shared across Admin, CEO, COO, HR, and Team Leader (backend scopes strictly) */}
          <Route element={<RoleBasedRoute allowedRoles={['admin', 'ceo', 'coo', 'hr', 'team_leader']} />}>
            <Route path="/admin/results" element={<Results />} />
            <Route path="/admin/assessments" element={<AssessmentHub />} />
          </Route>

          {/* Strictly Admin-Only Management, System, Security, Audit, and Backups */}
          <Route element={<RoleBasedRoute allowedRoles={['admin']} requiredPermissions={['dashboard:admin']} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/employee-requests" element={<EmployeeRequests />} />
            <Route path="/admin/policies" element={<Policies />} />
            <Route path="/admin/requests" element={<Requests />} />
            <Route path="/admin/feedback" element={<Feedback />} />
            <Route path="/admin/security" element={<SecuritySettings />} />
            <Route path="/admin/audit" element={<AuditHistory />} />
            <Route path="/admin/backups" element={<BackupRecovery />} />
            <Route path="/admin/support" element={<SupportHub />} />
            <Route path="/admin/security-audit" element={<SecurityAuditHub />} />
          </Route>
        </Route>
      </Route>

      <Route path="/" element={<RootRedirect />} />
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
