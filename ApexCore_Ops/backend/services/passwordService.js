const bcrypt = require('bcryptjs');
const config = require('../config/environment');
const { PASSWORD_POLICY_REGEX } = require('../utils/constants');
const { generateTemporaryPassword } = require('../utils/generateToken');
const { AppError } = require('../utils/responseHandler');

async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), config.bcryptSaltRounds);
}

async function comparePassword(plainPassword, hash) {
  if (!plainPassword || !hash) return false;
  return bcrypt.compare(String(plainPassword), hash);
}

function validatePasswordStrength(password, label = 'Password') {
  if (typeof password !== 'string' || password.length === 0 || !PASSWORD_POLICY_REGEX.test(password)) {
    throw new AppError(
      `${label} must be between 1 and 128 characters.`,
      400,
      'WEAK_PASSWORD'
    );
  }
  return true;
}

async function createTemporaryPasswordBundle() {
  const plain = generateTemporaryPassword(14);
  const hash = await hashPassword(plain);
  return { temporaryPassword: plain, passwordHash: hash };
}

module.exports = {
  hashPassword,
  comparePassword,
  validatePasswordStrength,
  createTemporaryPasswordBundle,
};
