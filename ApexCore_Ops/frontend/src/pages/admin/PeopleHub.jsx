import { useState, useEffect, useCallback, useMemo } from 'react';
import { Users, UserPlus } from 'lucide-react';
import { teamService } from '../../services/teamService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import ModuleHub from '../../components/common/ModuleHub';
import EmployeeManagement from './EmployeeManagement';
import EmployeeRequests from './EmployeeRequests';

export default function PeopleHub() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();

  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);

  const loadRefs = useCallback(async () => {
    try {
      const [depts, tms] = await Promise.all([
        teamService.listDepartments(false),
        teamService.list(false),
      ]);
      setDepartments(depts);
      setTeams(tms);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  const tabs = useMemo(() => {
    const list = [
      {
        id: 'employees',
        label: 'Employees',
        icon: Users,
        description: isAdmin
          ? 'Manage active workforce, former employee historical records, and single-display temporary account creation.'
          : 'Authorized HR read-only directory of current and former company personnel.',
      },
    ];
    if (isAdmin) {
      list.push({
        id: 'registrations',
        label: 'Registration Requests',
        icon: UserPlus,
        description: 'Review self-registered accounts and assign unique Employee IDs with Step-up Security.',
      });
    }
    return list;
  }, [isAdmin]);

  return (
    <ModuleHub
      title="People Management"
      description="Centralized employee directory, historical personnel records, and registration approvals."
      tabs={tabs}
      defaultTab="employees"
    >
      {(activeTab) =>
        activeTab === 'registrations' && isAdmin ? (
          <EmployeeRequests
            embedded
            departmentsProp={departments}
            teamsProp={teams}
            onRefreshRefs={loadRefs}
          />
        ) : (
          <EmployeeManagement
            embedded
            departmentsProp={departments}
            teamsProp={teams}
            onRefreshRefs={loadRefs}
          />
        )
      }
    </ModuleHub>
  );
}
