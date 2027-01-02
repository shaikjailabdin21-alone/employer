import { useAuth } from '../../context/AuthContext';
import CEODashboard from '../../pages/ceo/CEODashboard';
import COODashboard from '../../pages/coo/COODashboard';
import AdminDashboard from '../../pages/admin/AdminDashboard';
import DesignerDashboard from '../../pages/designer/DesignerDashboard';
import DeveloperDashboard from '../../pages/developer/DeveloperDashboard';
import EmployeeDashboard from '../../pages/employee/EmployeeDashboard';
import SupportDashboard from '../../pages/support/SupportDashboard';
import HRDashboard from '../../pages/hr/HRDashboard';
import TeamLeaderDashboard from '../../pages/teamleader/TeamLeaderDashboard';

export default function RoleBasedDashboard() {
  const { user } = useAuth();
  switch (user?.role) {
    case 'ceo':
      return <CEODashboard />;
    case 'coo':
      return <COODashboard />;
    case 'admin':
      return <AdminDashboard />;
    case 'designer':
      return <DesignerDashboard />;
    case 'developer':
      return <DeveloperDashboard />;
    case 'support_staff':
      return <SupportDashboard />;
    case 'hr':
      return <HRDashboard />;
    case 'team_leader':
      return <TeamLeaderDashboard />;
    default:
      return <EmployeeDashboard />;
  }
}
