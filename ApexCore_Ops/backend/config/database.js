const mongoose = require('mongoose');
const config = require('./environment');

mongoose.set('strictQuery', true);

async function connectDatabase(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    if (config.nodeEnv !== 'test') {
      console.warn('[MongoDB] Disconnected');
    }
  });

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
    autoIndex: true,
  });

  if (config.nodeEnv !== 'test') {
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
  }
  return conn.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDatabase, disconnectDatabase };
