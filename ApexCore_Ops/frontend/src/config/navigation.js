import {
  LayoutDashboard,
  Users,
  UserPlus,
  Building2,
  Network,
  FolderKanban,
  ClipboardCheck,
  CalendarClock,
  Award,
  FileText,
  Inbox,
  MessageSquareLock,
  Bell,
  ShieldCheck,
  History,
  DatabaseBackup,
  User,
  LogOut,
  ClipboardList,
} from 'lucide-react';

/**
 * Reusable role-based navigation configuration.
 * Admin sidebar uses sectioned enterprise navigation with exact routes and
 * expandable Assessment Management submenu. Employee, HR, and Team Leader
 * navigation remain unchanged.
 */
export function getNavigationForRole(role, unreadCount = 0) {
  if (role === 'admin') {
    return [
      { type: 'section', id: 'sec-main', label: 'MAIN MENU' },
      { id: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
      { id: 'employees', label: 'Employees', to: '/admin/employees', icon: Users },
      { id: 'registration-queue', label: 'Registration Queue', to: '/admin/employee-requests', icon: UserPlus },
      { id: 'departments', label: 'Departments', to: '/admin/departments', icon: Building2 },
      { id: 'teams', label: 'Teams', to: '/admin/teams', icon: Network },
      { id: 'projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },

      { type: 'section', id: 'sec-assessment', label: 'ASSESSMENT MANAGEMENT' },
      {
        id: 'assessments',
        label: 'Assessment Management',
        icon: ClipboardCheck,
        children: [
          { to: '/admin/tests', label: 'Weekly Exams', icon: CalendarClock },
          { to: '/admin/results', label: 'Marks & Results', icon: Award },
        ],
      },

      { type: 'section', id: 'sec-company', label: 'COMPANY MANAGEMENT' },
      { id: 'policies', label: 'Company Policies', to: '/admin/policies', icon: FileText },
      { id: 'requests', label: 'Employee Requests', to: '/admin/requests', icon: Inbox },
      { id: 'feedback', label: 'Confidential Feedback', to: '/admin/feedback', icon: MessageSquareLock },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },

      { type: 'section', id: 'sec-system', label: 'SYSTEM MANAGEMENT' },
      { id: 'security', label: 'Security Settings', to: '/admin/security', icon: ShieldCheck },
      { id: 'audit', label: 'Audit History', to: '/admin/audit', icon: History },
      { id: 'backups', label: 'Backup & Recovery', to: '/admin/backups', icon: DatabaseBackup },

      { type: 'section', id: 'sec-account', label: 'ACCOUNT' },
      { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
      { id: 'sign-out', label: 'Sign Out', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'hr') {
    return [
      { id: 'hr-dashboard', label: 'HR Dashboard', to: '/hr/dashboard', icon: LayoutDashboard },
      { id: 'employees', label: 'Employees', to: '/admin/people?tab=employees', matchPath: '/admin/people', icon: Users },
      { id: 'departments', label: 'Departments', to: '/admin/organization?tab=departments', matchPath: '/admin/organization', matchTab: 'departments', defaultTab: true, icon: Building2 },
      { id: 'teams', label: 'Teams', to: '/admin/organization?tab=teams', matchPath: '/admin/organization', matchTab: 'teams', icon: Network },
      { id: 'projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },
      { id: 'tests', label: 'Weekly Exams', to: '/admin/tests', icon: ClipboardList },
      { id: 'results', label: 'Marks & Results', to: '/admin/results', icon: Award },
      { id: 'policies', label: 'Policies', to: '/employee/policies', icon: FileText },
      { id: 'my-requests', label: 'My Requests', to: '/employee/requests', icon: Inbox },
      { id: 'my-feedback', label: 'My Feedback', to: '/employee/feedback', icon: MessageSquareLock },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
      { id: 'logout', label: 'Logout', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'team_leader') {
    return [
      { id: 'tl-dashboard', label: 'Team Dashboard', to: '/team-leader/dashboard', icon: LayoutDashboard },
      { id: 'team-projects', label: 'Team Projects', to: '/employee/projects', icon: FolderKanban },
      { id: 'team-results', label: 'Team Results', to: '/admin/results', icon: Award },
      { id: 'policies', label: 'Policies', to: '/employee/policies', icon: FileText },
      { id: 'my-requests', label: 'My Requests', to: '/employee/requests', icon: Inbox },
      { id: 'my-feedback', label: 'My Feedback', to: '/employee/feedback', icon: MessageSquareLock },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
      { id: 'logout', label: 'Logout', icon: LogOut, action: 'logout' },
    ];
  }

  return [
    { id: 'emp-dashboard', label: 'My Dashboard', to: '/employee/dashboard', icon: LayoutDashboard },
    { id: 'emp-projects', label: 'My Projects', to: '/employee/projects', icon: FolderKanban },
    { id: 'emp-results', label: 'Tests & Results', to: '/employee/results', icon: Award },
    { id: 'emp-policies', label: 'Company Policies', to: '/employee/policies', icon: FileText },
    { id: 'emp-requests', label: 'My Requests', to: '/employee/requests', icon: Inbox },
    { id: 'emp-feedback', label: 'Confidential Feedback', to: '/employee/feedback', icon: MessageSquareLock },
    { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
    { id: 'logout', label: 'Logout', icon: LogOut, action: 'logout' },
  ];
}
