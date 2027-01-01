const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env before importing local modules
dotenv.config({ path: path.resolve(__dirname, '.env') });

const cron = require('node-cron');
const app = require('./app');
const config = require('./config/environment');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { createBackup } = require('./services/backupService');

let scheduledTask = null;

function startBackupScheduler() {
  if (!config.backup.scheduleEnabled) {
    console.log('[BackupScheduler] Disabled (set BACKUP_SCHEDULE_ENABLED=true to enable automated backups).');
    return;
  }
  if (!cron.validate(config.backup.cronExpression)) {
    console.error(`[BackupScheduler] Invalid cron expression: ${config.backup.cronExpression}`);
    return;
  }
  scheduledTask = cron.schedule(config.backup.cronExpression, async () => {
    try {
      const backup = await createBackup({
        triggerType: 'scheduled',
        notes: `Scheduled backup (${config.backup.cronExpression})`,
      });
      console.log(`[BackupScheduler] Created scheduled backup ${backup.backupId}`);
    } catch (err) {
      console.error('[BackupScheduler] Scheduled backup failed:', err.message);
    }
  });
  console.log(`[BackupScheduler] Active with schedule: ${config.backup.cronExpression}`);
}

async function startServer() {
  try {
    await connectDatabase();
    startBackupScheduler();

    const server = app.listen(config.port, () => {
      console.log('====================================================');
      console.log('  FULLNESS LABS – ApexCore Ops API Server');
      console.log('  "One Platform. Complete Control."');
      console.log(`  Environment : ${config.nodeEnv}`);
      console.log(`  Listening   : http://localhost:${config.port}`);
      console.log(`  Client CORS : ${config.clientUrl}`);
      console.log('====================================================');
    });

    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Closing gracefully...`);
      if (scheduledTask) scheduledTask.stop();
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    process.exit(1);
  }
}

startServer();
