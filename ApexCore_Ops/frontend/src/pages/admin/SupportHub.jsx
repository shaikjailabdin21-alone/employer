import { useMemo } from 'react';
import { Inbox, MessageSquareLock } from 'lucide-react';
import ModuleHub from '../../components/common/ModuleHub';
import Requests from './Requests';
import Feedback from './Feedback';

export default function SupportHub() {
  const tabs = useMemo(
    () => [
      {
        id: 'requests',
        label: 'Employee Requests',
        icon: Inbox,
        description: 'Review and respond to employee leave, access, equipment, and operational requests.',
      },
      {
        id: 'feedback',
        label: 'Confidential Feedback',
        icon: MessageSquareLock,
        description: 'Restricted exclusively to authorized Administrators and each submitter. Message content is omitted from Audit Logs.',
      },
    ],
    []
  );

  return (
    <ModuleHub
      title="Employee Support"
      description="Centralized queue for operational requests and strictly confidential employee feedback."
      tabs={tabs}
      defaultTab="requests"
    >
      {(activeTab) => (activeTab === 'feedback' ? <Feedback embedded /> : <Requests embedded />)}
    </ModuleHub>
  );
}
