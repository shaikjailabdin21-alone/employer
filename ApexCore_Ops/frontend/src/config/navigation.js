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
  CheckSquare,
  BarChart3,
  Briefcase,
  Palette,
  Code2,
  Wrench,
  Clock,
  Send,
  Activity,
} from 'lucide-react';

/**
 * Single centralized role-based sidebar navigation config.
 * Every role receives strictly the sections, links, and submenus authorized
 * by backend RBAC permissions.
 */
export function getNavigationForRole(role, unreadCount = 0) {
  if (role === 'ceo') {
    return [
      { type: 'section', id: 'sec-exec', label: 'EXECUTIVE' },
      { id: 'ceo-dashboard', label: 'Executive Overview', to: '/ceo/dashboard', icon: LayoutDashboard },
      { id: 'ceo-performance', label: 'Company Performance', to: '/admin/reports?view=executive', matchPath: '/admin/reports', icon: BarChart3 },
      { id: 'ceo-departments', label: 'Departments', to: '/admin/departments', icon: Building2 },
      { id: 'ceo-leadership', label: 'Leadership Info', to: '/ceo/leadership', icon: Briefcase },
      { id: 'ceo-employees', label: 'Employee Overview', to: '/admin/employees', icon: Users },
      { id: 'ceo-projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },
      { id: 'ceo-certs', label: 'Certificates', to: '/admin/certificates', icon: Award },
      { type: 'section', id: 'sec-account', label: 'ACCOUNT' },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
      { id: 'sign-out', label: 'Sign Out', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'coo') {
    return [
      { type: 'section', id: 'sec-ops', label: 'OPERATIONS' },
      { id: 'coo-dashboard', label: 'Operations Overview', to: '/coo/dashboard', icon: LayoutDashboard },
      { id: 'coo-employees', label: 'Employees', to: '/admin/employees', icon: Users },
      { id: 'coo-departments', label: 'Department Activities', to: '/admin/departments', icon: Building2 },
      { id: 'coo-teams', label: 'Teams', to: '/admin/teams', icon: Network },
      { id: 'coo-tasks', label: 'Task Monitoring', to: '/admin/tasks', icon: CheckSquare },
      { id: 'coo-attendance', label: 'Attendance', to: '/admin/attendance', icon: Clock },
      { id: 'coo-projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },
      { id: 'coo-reports', label: 'Operational Reports', to: '/admin/reports?view=operations', matchPath: '/admin/reports', icon: BarChart3 },
      { type: 'section', id: 'sec-account', label: 'ACCOUNT' },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
      { id: 'sign-out', label: 'Sign Out', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'admin') {
    return [
      { type: 'section', id: 'sec-main', label: 'MAIN MENU' },
      { id: 'dashboard', label: 'Admin Overview', to: '/admin/dashboard', icon: LayoutDashboard },
      { id: 'users', label: 'User Management', to: '/admin/users', icon: ShieldCheck },
      { id: 'employees', label: 'Employees', to: '/admin/employees', icon: Users },
      { id: 'registration-queue', label: 'Registration Queue', to: '/admin/employee-requests', icon: UserPlus },
      { id: 'departments', label: 'Departments', to: '/admin/departments', icon: Building2 },
      { id: 'teams', label: 'Teams', to: '/admin/teams', icon: Network },
      { id: 'projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },
      { id: 'tasks', label: 'Task Management', to: '/admin/tasks', icon: CheckSquare },
      { id: 'attendance', label: 'Attendance', to: '/admin/attendance', icon: Clock },
      { id: 'certificates', label: 'Certificates', to: '/admin/certificates', icon: Award },
      { id: 'reports', label: 'Reports', to: '/admin/reports', icon: BarChart3 },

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

  if (role === 'designer') {
    return [
      { type: 'section', id: 'sec-design', label: 'DESIGN STUDIO' },
      { id: 'designer-dashboard', label: 'Designer Overview', to: '/designer/dashboard', icon: LayoutDashboard },
      { id: 'design-tasks', label: 'Design Tasks', to: '/my-tasks?category=design', matchPath: '/my-tasks', icon: Palette },
      { id: 'design-projects', label: 'Projects', to: '/employee/projects', icon: FolderKanban },
      { id: 'design-submissions', label: 'Design Submissions', to: '/my-tasks?status=submitted', matchPath: '/my-tasks', icon: Send },
      { id: 'design-feedback', label: 'Feedback', to: '/employee/feedback', icon: MessageSquareLock },
      { id: 'my-attendance', label: 'My Attendance', to: '/my-attendance', icon: Clock },
      { type: 'section', id: 'sec-account', label: 'ACCOUNT' },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'Personal Profile', to: '/profile', icon: User },
      { id: 'sign-out', label: 'Sign Out', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'developer') {
    return [
      { type: 'section', id: 'sec-dev', label: 'ENGINEERING' },
      { id: 'developer-dashboard', label: 'Developer Overview', to: '/developer/dashboard', icon: LayoutDashboard },
      { id: 'dev-tasks', label: 'Development Tasks', to: '/my-tasks?category=development', matchPath: '/my-tasks', icon: Code2 },
      { id: 'dev-projects', label: 'Projects', to: '/employee/projects', icon: FolderKanban },
      { id: 'dev-progress', label: 'Progress Tracking', to: '/my-tasks?status=in_progress', matchPath: '/my-tasks', icon: Activity },
      { id: 'my-attendance', label: 'My Attendance', to: '/my-attendance', icon: Clock },
      { id: 'dev-policies', label: 'Policies', to: '/employee/policies', icon: FileText },
      { type: 'section', id: 'sec-account', label: 'ACCOUNT' },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'Personal Profile', to: '/profile', icon: User },
      { id: 'sign-out', label: 'Sign Out', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'support_staff') {
    return [
      { type: 'section', id: 'sec-support', label: 'SUPPORT & DUTIES' },
      { id: 'support-dashboard', label: 'Support Overview', to: '/support/dashboard', icon: LayoutDashboard },
      { id: 'my-attendance', label: 'My Attendance', to: '/my-attendance', icon: Clock },
      { id: 'support-duties', label: 'Assigned Duties', to: '/my-tasks?category=duty', matchPath: '/my-tasks', icon: Wrench },
      { id: 'support-updates', label: 'Task Updates', to: '/my-tasks?status=in_progress', matchPath: '/my-tasks', icon: CheckSquare },
      { id: 'support-requests', label: 'My Requests', to: '/employee/requests', icon: Inbox },
      { type: 'section', id: 'sec-account', label: 'ACCOUNT' },
      { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
      { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
      { id: 'sign-out', label: 'Sign Out', icon: LogOut, action: 'logout' },
    ];
  }

  if (role === 'hr') {
    return [
      { id: 'hr-dashboard', label: 'HR Dashboard', to: '/hr/dashboard', icon: LayoutDashboard },
      { id: 'employees', label: 'Employees', to: '/admin/employees', icon: Users },
      { id: 'departments', label: 'Departments', to: '/admin/departments', icon: Building2 },
      { id: 'teams', label: 'Teams', to: '/admin/teams', icon: Network },
      { id: 'attendance', label: 'Attendance', to: '/admin/attendance', icon: Clock },
      { id: 'projects', label: 'Projects', to: '/admin/projects', icon: FolderKanban },
      { id: 'certificates', label: 'Certificates', to: '/admin/certificates', icon: Award },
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
      { id: 'my-attendance', label: 'My Attendance', to: '/my-attendance', icon: Clock },
      { id: 'my-tasks', label: 'My Tasks', to: '/my-tasks', icon: CheckSquare },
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
    { id: 'emp-dashboard', label: 'Employee Overview', to: '/employee/dashboard', icon: LayoutDashboard },
    { id: 'my-attendance', label: 'My Attendance', to: '/my-attendance', icon: Clock },
    { id: 'my-tasks', label: 'My Tasks', to: '/my-tasks', icon: CheckSquare },
    { id: 'emp-projects', label: 'My Projects', to: '/employee/projects', icon: FolderKanban },
    { id: 'emp-results', label: 'Exams & Results', to: '/employee/results', icon: Award },
    { id: 'emp-certs', label: 'My Certificates', to: '/profile?tab=certificates', icon: Award },
    { id: 'emp-policies', label: 'Company Policies', to: '/employee/policies', icon: FileText },
    { id: 'emp-requests', label: 'My Requests', to: '/employee/requests', icon: Inbox },
    { id: 'emp-feedback', label: 'Confidential Feedback', to: '/employee/feedback', icon: MessageSquareLock },
    { id: 'notifications', label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'My Profile', to: '/profile', icon: User },
    { id: 'logout', label: 'Logout', icon: LogOut, action: 'logout' },
  ];
}
