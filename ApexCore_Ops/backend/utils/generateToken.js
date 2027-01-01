const crypto = require('crypto');
const { TEMP_PASSWORD_LENGTH } = require('./constants');

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SPECIAL = '!@#$%^&*()-_=+[]{}';
const ALL_CHARS = UPPER + LOWER + DIGITS + SPECIAL;

function generateRandomHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function generateReferenceCode(prefix = 'REF', bytes = 4) {
  return `${prefix}-${crypto.randomBytes(bytes).toString('hex').toUpperCase()}`;
}

/**
 * Generates a unique cryptographically random temporary password of exact length 14
 * containing at least one uppercase letter, lowercase letter, digit, and symbol.
 */
function generateTemporaryPassword(length = TEMP_PASSWORD_LENGTH) {
  const finalLength = Math.max(length, 14);
  const chars = [
    UPPER[crypto.randomInt(0, UPPER.length)],
    LOWER[crypto.randomInt(0, LOWER.length)],
    DIGITS[crypto.randomInt(0, DIGITS.length)],
    SPECIAL[crypto.randomInt(0, SPECIAL.length)],
  ];
  for (let i = chars.length; i < finalLength; i += 1) {
    chars.push(ALL_CHARS[crypto.randomInt(0, ALL_CHARS.length)]);
  }
  // Cryptographic Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

module.exports = {
  generateRandomHex,
  sha256,
  generateReferenceCode,
  generateTemporaryPassword,
};
