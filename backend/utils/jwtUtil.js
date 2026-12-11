const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const RevokedToken = require('../models/RevokedToken');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || !secret.trim()) {
    console.error('\n================================================================================');
    console.error('APPLICATION STARTUP ERROR: Missing Required Environment Variable');
    console.error('--------------------------------------------------------------------------------');
    console.error("The environment variable 'JWT_SECRET' is not set.");
    console.error('For security reasons, no hardcoded JWT secret is configured.');
    console.error('Please set JWT_SECRET in your .env file or environment before starting.');
    console.error('================================================================================\n');
    throw new Error("Startup aborted: Missing required environment variable 'JWT_SECRET'.");
  }
  return secret.trim();
}

function validateJwtConfig() {
  getJwtSecret();
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token), 'utf8').digest('hex');
}

function signToken(admin, options = {}) {
  const secret = getJwtSecret();
  const expiresIn = (options.expiresIn || process.env.JWT_EXPIRES_IN || '8h').trim();
  const jti = crypto.randomUUID();
  const payload = {
    sub: String(admin._id),
    userId: admin.userId,
    role: admin.role,
    jti
  };
  if (options.isDemoSession) {
    payload.isDemoSession = true;
  }
  return jwt.sign(payload, secret, { expiresIn });
}

function verifyTokenSignature(token) {
  if (!token) {
    return null;
  }
  const secret = getJwtSecret();
  return jwt.verify(token, secret);
}

async function isTokenRevoked(token) {
  if (!token) {
    return true;
  }
  const tokenHash = hashToken(token);
  const existing = await RevokedToken.exists({ tokenHash });
  return Boolean(existing);
}

async function verifyToken(token) {
  const decoded = verifyTokenSignature(token);
  if (!decoded || !decoded.sub) {
    return null;
  }
  if (await isTokenRevoked(token)) {
    return null;
  }
  return decoded;
}

async function revokeToken(token) {
  if (!token) {
    return;
  }
  const secret = getJwtSecret();
  let decoded = null;
  try {
    decoded = jwt.verify(token, secret, { ignoreExpiration: true });
  } catch {
    return;
  }

  const tokenHash = hashToken(token);
  const expiresAt =
    decoded && typeof decoded.exp === 'number'
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 8 * 60 * 60 * 1000);

  await RevokedToken.updateOne(
    { tokenHash },
    {
      $setOnInsert: {
        tokenHash,
        jti: (decoded && decoded.jti) || null,
        adminId: (decoded && decoded.sub) || null,
        expiresAt
      }
    },
    { upsert: true }
  );
}

async function clearRevokedTokens() {
  await RevokedToken.deleteMany({});
}

module.exports = {
  validateJwtConfig,
  hashToken,
  signToken,
  verifyTokenSignature,
  isTokenRevoked,
  verifyToken,
  revokeToken,
  clearRevokedTokens
};
