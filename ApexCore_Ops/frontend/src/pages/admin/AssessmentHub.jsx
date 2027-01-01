import { useState, useEffect, useCallback, useMemo } from 'react';
import { ClipboardList, Award } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { getApiErrorMessage } from '../../services/api';
import ModuleHub from '../../components/common/ModuleHub';
import Tests from './Tests';
import Results from './Results';

export default function AssessmentHub() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canViewTests = user?.role === 'admin' || user?.role === 'hr';
  const { addToast } = useNotifications();

  const [tests, setTests] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRefs = useCallback(async () => {
    setLoading(true);
    try {
      const [testList, empList] = await Promise.all([
        opsService.listTests(),
        isAdmin ? employeeService.list({ view: 'current' }) : Promise.resolve([]),
      ]);
      setTests(testList);
      setEmployees(empList);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, addToast]);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  const tabs = useMemo(() => {
    const list = [];
    if (canViewTests) {
      list.push({
        id: 'tests',
        label: 'Weekly Exams',
        icon: ClipboardList,
        description: isAdmin
          ? 'Publish multi-subject weekly exams with per-subject topics and editable Other subject support.'
          : 'Authorized HR read-only view of weekly exams and subject topics.',
      });
    }
    list.push({
      id: 'results',
      label: 'Marks & Results',
      icon: Award,
      description: isAdmin
        ? 'Manage subject-wise marks, Academy & Startup interests, complete profiles, and visit/joining schedules.'
        : user?.role === 'team_leader'
        ? 'Authorized read-only view of your assigned team members’ published results.'
        : 'Company-wide authorized read-only view of employee marks, results, and schedules.',
    });
    return list;
  }, [canViewTests, isAdmin, user?.role]);

  return (
    <ModuleHub
      title="Assessment Management"
      description="Manage weekly multi-subject tests and authorized employee assessment results."
      tabs={tabs}
      defaultTab={canViewTests ? 'tests' : 'results'}
    >
      {(activeTab) =>
        activeTab === 'tests' && canViewTests ? (
          <Tests
            embedded
            testsProp={tests}
            loadingProp={loading}
            onTestsChange={loadRefs}
          />
        ) : (
          <Results
            embedded
            testsProp={tests}
            employeesProp={isAdmin ? employees : undefined}
          />
        )
      }
    </ModuleHub>
  );
}
