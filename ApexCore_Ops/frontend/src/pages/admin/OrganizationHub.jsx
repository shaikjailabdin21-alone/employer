import { useState, useEffect, useCallback, useMemo } from 'react';
import { Building2, Network } from 'lucide-react';
import { teamService } from '../../services/teamService';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import ModuleHub from '../../components/common/ModuleHub';
import Departments from './Departments';
import Teams from './Teams';

export default function OrganizationHub() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { addToast } = useNotifications();

  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRefs = useCallback(async () => {
    setLoading(true);
    try {
      const [depts, tms, emps] = await Promise.all([
        teamService.listDepartments(true),
        teamService.list(true),
        employeeService.list({ view: 'current' }),
      ]);
      setDepartments(depts);
      setTeams(tms);
      setEmployees(emps);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  const tabs = useMemo(
    () => [
      {
        id: 'departments',
        label: 'Departments',
        icon: Building2,
        description: isAdmin
          ? 'Manage organizational departments, heads, and active headcount breakdown.'
          : 'Authorized HR read-only view of organizational departments and headcount.',
      },
      {
        id: 'teams',
        label: 'Teams',
        icon: Network,
        description: 'One primary team per employee, active Team Leader assignments, and preserved historical membership.',
      },
    ],
    [isAdmin]
  );

  return (
    <ModuleHub
      title="Organization Management"
      description="Unified management of company departments, teams, leadership, and membership history."
      tabs={tabs}
      defaultTab="departments"
    >
      {(activeTab) =>
        activeTab === 'teams' ? (
          <Teams
            embedded
            teamsProp={teams}
            departmentsProp={departments}
            employeesProp={employees}
            loadingProp={loading}
            onRefreshRefs={loadRefs}
          />
        ) : (
          <Departments
            embedded
            departmentsProp={departments}
            employeesProp={employees}
            loadingProp={loading}
            onRefreshRefs={loadRefs}
          />
        )
      }
    </ModuleHub>
  );
}
