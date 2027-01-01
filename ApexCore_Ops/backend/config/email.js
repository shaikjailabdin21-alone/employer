const nodemailer = require('nodemailer');
const config = require('./environment');

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);
}

function getTransporter() {
  if (!isSmtpConfigured()) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });
  }
  return cachedTransporter;
}

async function verifyEmailConfig() {
  const transporter = getTransporter();
  if (!transporter) {
    return { configured: false, verified: false, reason: 'SMTP credentials not configured in environment.' };
  }
  try {
    await transporter.verify();
    return { configured: true, verified: true };
  } catch (err) {
    return { configured: true, verified: false, reason: err.message };
  }
}

module.exports = { getTransporter, isSmtpConfigured, verifyEmailConfig };
