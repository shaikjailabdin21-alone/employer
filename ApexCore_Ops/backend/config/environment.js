const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

// Require explicit secrets in production; generate ephemeral random fallbacks only outside prod
// if env vars were not provided so no static hardcoded secret ever exists in source code.
function resolveSecret(envKey) {
  const val = process.env[envKey];
  if (val && val.trim().length >= 16) return val.trim();
  if (isProd) {
    throw new Error(`Missing or weak required production environment variable: ${envKey}`);
  }
  return crypto.randomBytes(32).toString('hex');
}

const config = {
  nodeEnv,
  isProd,
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/apexcore_ops',
  jwtSecret: resolveSecret('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshSecret: resolveSecret('JWT_REFRESH_SECRET'),
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  bcryptSaltRounds: Math.min(Math.max(parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 12, 4), 14),
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    from: process.env.SMTP_FROM || 'FULLNESS LABS – ApexCore Ops <no-reply@fullnesslabs.local>',
  },
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').trim(),
  backup: {
    encryptionKey: resolveSecret('BACKUP_ENCRYPTION_KEY'),
    dir: path.resolve(__dirname, '..', process.env.BACKUP_DIR || 'backups'),
    minKeep: Math.max(parseInt(process.env.BACKUP_MIN_KEEP, 10) || 3, 1),
    retentionDays: Math.max(parseInt(process.env.BACKUP_RETENTION_DAYS, 10) || 30, 1),
    scheduleEnabled: process.env.BACKUP_SCHEDULE_ENABLED === 'true',
    cronExpression: process.env.BACKUP_CRON || '0 2 * * *',
  },
  uploadsDir: path.resolve(__dirname, '..', 'uploads', 'projects'),
  certificatesDir: path.resolve(__dirname, '..', 'uploads', 'certificates'),
};

module.exports = config;
