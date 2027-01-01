import { useMemo } from 'react';
import { ShieldCheck, History, DatabaseBackup } from 'lucide-react';
import ModuleHub from '../../components/common/ModuleHub';
import SecuritySettings from './SecuritySettings';
import AuditHistory from './AuditHistory';
import BackupRecovery from './BackupRecovery';

export default function SecurityAuditHub() {
  const tabs = useMemo(
    () => [
      {
        id: 'security',
        label: 'Security Settings',
        icon: ShieldCheck,
        description: 'Configure your individual Step-up password, inspect SMTP and audit chain integrity, and Owner safeguards.',
      },
      {
        id: 'audit',
        label: 'Audit History',
        icon: History,
        description: 'Append-only, SHA-256 hash-chained record log. Modification and deletion are strictly blocked at schema and API layers.',
      },
      {
        id: 'backups',
        label: 'Backup & Recovery',
        icon: DatabaseBackup,
        description: 'AES-256-GCM encrypted backups with tamper detection, retention controls, minimum-keep policy, and Audit History preservation.',
      },
    ],
    []
  );

  return (
    <ModuleHub
      title="Security & Audit"
      description="Manage Admin Step-up Security, verify immutable audit logs, and operate encrypted backups."
      tabs={tabs}
      defaultTab="security"
    >
      {(activeTab) => {
        if (activeTab === 'audit') return <AuditHistory embedded />;
        if (activeTab === 'backups') return <BackupRecovery embedded />;
        return <SecuritySettings embedded />;
      }}
    </ModuleHub>
  );
}
