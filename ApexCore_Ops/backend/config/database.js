const mongoose = require('mongoose');
const config = require('./environment');

mongoose.set('strictQuery', true);

let listenersAttached = false;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logReplicaErrors(err) {
  if (!err?.reason?.servers) return;
  for (const [host, desc] of err.reason.servers.entries()) {
    if (desc?.error?.message) {
      console.error(`[MongoDB] Server ${host} (${desc.type}): ${desc.error.message}`);
    }
  }
}

async function connectDatabase(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!listenersAttached) {
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      if (config.nodeEnv !== 'test') {
        console.warn('[MongoDB] Disconnected');
      }
    });
    listenersAttached = true;
  }

  const isTest = config.nodeEnv === 'test';
  const maxAttempts = isTest ? 1 : 3;
  const options = {
    serverSelectionTimeoutMS: isTest ? 10000 : 30000,
    connectTimeoutMS: isTest ? 10000 : 30000,
    socketTimeoutMS: 45000,
    autoIndex: true,
    ...(uri.includes('[::1]') ? {} : { family: 4 }),
  };

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      if (!isTest && attempt > 1) {
        console.log(`[MongoDB] Retrying connection (${attempt}/${maxAttempts})...`);
      }
      const conn = await mongoose.connect(uri, options);
      if (!isTest) {
        console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
      }
      return conn.connection;
    } catch (err) {
      lastError = err;
      if (!isTest) {
        console.error(`[MongoDB] Attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
        logReplicaErrors(err);
      }
      if (attempt < maxAttempts) {
        await wait(2000 * attempt);
      }
    }
  }

  throw lastError;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDatabase, disconnectDatabase };
