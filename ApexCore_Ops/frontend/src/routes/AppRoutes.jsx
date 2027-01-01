import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import RoleBasedRoute from './RoleBasedRoute';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../utils/formatters';
import Loader from '../components/common/Loader';

import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import ChangePassword from '../pages/auth/ChangePassword';

import AdminLogin from '../pages/admin/AdminLogin';
import AdminDashboard from '../pages/admin/AdminDashboard';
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

function RootRedirect() {
  const { user, isAuthenticated, mustChangePassword, loading } = useAuth();
  if (loading) return <Loader label="Checking session..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (mustChangePassword) return <Navigate to="/change-password" replace />;
  return <Navigate to={getHomeRouteForRole(user?.role)} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin" element={<AdminLogin />} />

      {/* First-login mandatory password change route */}
      <Route element={<ProtectedRoute allowTempPassword />}>
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      {/* Authenticated Shell */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          {/* Shared across all authenticated roles */}
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/account-security" element={<Navigate to="/profile?tab=security" replace />} />

          {/* Self-service pages (available to all roles for their own data) */}
          <Route path="/employee/projects" element={<MyProjects />} />
          <Route path="/employee/results" element={<MyResults />} />
          <Route path="/employee/policies" element={<MyPolicies />} />
          <Route path="/employee/requests" element={<MyRequests />} />
          <Route path="/employee/feedback" element={<MyFeedback />} />

          {/* Employee Dashboard */}
          <Route element={<RoleBasedRoute allowedRoles={['employee']} />}>
            <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
          </Route>

          {/* HR Dashboard */}
          <Route element={<RoleBasedRoute allowedRoles={['hr']} />}>
            <Route path="/hr/dashboard" element={<HRDashboard />} />
          </Route>

          {/* Team Leader Dashboard */}
          <Route element={<RoleBasedRoute allowedRoles={['team_leader']} />}>
            <Route path="/team-leader/dashboard" element={<TeamLeaderDashboard />} />
          </Route>

          {/* Shared views for Admin & HR (UI hides write controls for HR; backend strictly enforces) */}
          <Route element={<RoleBasedRoute allowedRoles={['admin', 'hr']} />}>
            <Route path="/admin/employees" element={<EmployeeManagement />} />
            <Route path="/admin/departments" element={<Departments />} />
            <Route path="/admin/teams" element={<Teams />} />
            <Route path="/admin/projects" element={<Projects />} />
            <Route path="/admin/tests" element={<Tests />} />
            {/* Consolidated hub routes preserved */}
            <Route path="/admin/people" element={<PeopleHub />} />
            <Route path="/admin/organization" element={<OrganizationHub />} />
          </Route>

          {/* Marks & Results shared across Admin, HR, and Team Leader (backend scopes strictly) */}
          <Route element={<RoleBasedRoute allowedRoles={['admin', 'hr', 'team_leader']} />}>
            <Route path="/admin/results" element={<Results />} />
            <Route path="/admin/assessments" element={<AssessmentHub />} />
          </Route>

          {/* Strictly Admin-Only Management, System, Security, Audit, and Backups */}
          <Route element={<RoleBasedRoute allowedRoles={['admin']} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/employee-requests" element={<EmployeeRequests />} />
            <Route path="/admin/policies" element={<Policies />} />
            <Route path="/admin/requests" element={<Requests />} />
            <Route path="/admin/feedback" element={<Feedback />} />
            <Route path="/admin/security" element={<SecuritySettings />} />
            <Route path="/admin/audit" element={<AuditHistory />} />
            <Route path="/admin/backups" element={<BackupRecovery />} />
            {/* Consolidated hub routes preserved */}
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
