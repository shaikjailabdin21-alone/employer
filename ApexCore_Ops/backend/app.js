const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const config = require('./config/environment');
const { apiLimiter } = require('./middleware/rateLimitMiddleware');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const teamRoutes = require('./routes/teamRoutes');
const projectRoutes = require('./routes/projectRoutes');
const testRoutes = require('./routes/testRoutes');
const resultRoutes = require('./routes/resultRoutes');
const policyRoutes = require('./routes/policyRoutes');
const requestRoutes = require('./routes/requestRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const securityRoutes = require('./routes/securityRoutes');
const auditRoutes = require('./routes/auditRoutes');
const backupRoutes = require('./routes/backupRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const taskRoutes = require('./routes/taskRoutes');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = config.clientUrl.split(',').map((o) => o.trim());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not permitted by CORS policy.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Step-Up-Token', 'X-Step-Up-Password'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

if (config.nodeEnv !== 'test') {
  app.use(morgan(config.isProd ? 'combined' : 'dev'));
}

app.use('/api', apiLimiter);

// Root & API Index endpoints (prevents 404 when browsing http://localhost:5000 or /api/)
function sendApiIndex(_req, res) {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    service: 'FULLNESS LABS RECORDS API',
    tagline: 'One Platform. Complete Control.',
    status: 'running',
    database: dbReady ? 'connected' : 'disconnected',
    frontendUrl: config.clientUrl,
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      users: '/api/users',
      employees: '/api/employees',
      departments: '/api/departments',
      teams: '/api/teams',
      projects: '/api/projects',
      tests: '/api/tests',
      results: '/api/results',
      policies: '/api/policies',
      requests: '/api/requests',
      feedback: '/api/feedback',
      notifications: '/api/notifications',
      security: '/api/security',
      audit: '/api/audit',
      backups: '/api/backups',
      certificates: '/api/certificates',
      attendance: '/api/attendance',
      tasks: '/api/tasks',
    },
    timestamp: new Date().toISOString(),
  });
}

app.get('/favicon.ico', (_req, res) => res.status(204).end());
app.get('/', sendApiIndex);
app.get(['/api', '/api/'], sendApiIndex);

// Health endpoint
app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'FULLNESS LABS RECORDS API',
    tagline: 'One Platform. Complete Control.',
    database: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// Mount REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/policies', policyRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/backups', backupRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/tasks', taskRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
