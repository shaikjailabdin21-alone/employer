const jwt = require('jsonwebtoken');
const config = require('../config/environment');
const { STEP_UP_TOKEN_TTL } = require('../utils/constants');
const { sha256 } = require('../utils/generateToken');

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      isOwner: Boolean(user.isOwner),
      sv: user.sessionVersion || 0,
      mcp: Boolean(user.mustChangePassword),
      type: 'access',
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      sv: user.sessionVersion || 0,
      type: 'refresh',
    },
    config.jwtRefreshSecret,
    { expiresIn: config.jwtRefreshExpiresIn }
  );
}

function verifyAccessToken(token) {
  const decoded = jwt.verify(token, config.jwtSecret);
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, config.jwtRefreshSecret);
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

function signStepUpToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      sv: user.sessionVersion || 0,
      type: 'step_up',
    },
    config.jwtSecret,
    { expiresIn: STEP_UP_TOKEN_TTL }
  );
}

function verifyStepUpToken(token) {
  const decoded = jwt.verify(token, config.jwtSecret);
  if (decoded.type !== 'step_up') {
    throw new Error('Invalid step-up token type');
  }
  return decoded;
}

function cookieBaseOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
  };
}

function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie('apex_access', accessToken, {
    ...cookieBaseOptions(),
    maxAge: 60 * 60 * 1000, // cookie transport lifetime; JWT exp enforces exact TTL
  });
  if (refreshToken) {
    res.cookie('apex_refresh', refreshToken, {
      ...cookieBaseOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}

function clearAuthCookies(res) {
  res.clearCookie('apex_access', cookieBaseOptions());
  res.clearCookie('apex_refresh', cookieBaseOptions());
}

function hashRefreshToken(token) {
  return sha256(token);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  signStepUpToken,
  verifyStepUpToken,
  setAuthCookies,
  clearAuthCookies,
  hashRefreshToken,
};
