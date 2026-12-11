const crypto = require('crypto');

const PROTECTED_PRODUCTION_DATABASES = new Set([
  'gatepass_db',
  'gatepass_prod',
  'gatepass_production',
  'production',
  'prod',
  'admin',
  'local',
  'config'
]);

function normalizeDbName(dbName) {
  return typeof dbName === 'string' ? dbName.trim().toLowerCase() : '';
}

function isProtectedDatabaseName(dbName) {
  const normalized = normalizeDbName(dbName);
  if (!normalized) {
    return true;
  }
  return PROTECTED_PRODUCTION_DATABASES.has(normalized);
}

function isDemoModeEnabled() {
  return process.env.DEMO_MODE === 'true';
}

function isPublicDemoGuardSatisfied() {
  if (!isDemoModeEnabled()) {
    return false;
  }
  if (process.env.NODE_ENV !== 'production') {
    return true;
  }
  const hasKey = Boolean(process.env.DEMO_ACCESS_KEY && process.env.DEMO_ACCESS_KEY.trim());
  const allowUnkeyed = process.env.ALLOW_UNKEYED_PUBLIC_DEMO === 'true';
  return hasKey || allowUnkeyed;
}

function verifyDemoAccessKey(providedKey) {
  const configured = process.env.DEMO_ACCESS_KEY && process.env.DEMO_ACCESS_KEY.trim();
  if (!configured) {
    return true;
  }
  const incoming = typeof providedKey === 'string' ? providedKey.trim() : '';
  if (!incoming) {
    return false;
  }
  const expectedHash = crypto.createHash('sha256').update(configured, 'utf8').digest();
  const actualHash = crypto.createHash('sha256').update(incoming, 'utf8').digest();
  return crypto.timingSafeEqual(expectedHash, actualHash);
}

function isProductionDataProtected() {
  return process.env.PROTECT_PRODUCTION_DATA === 'true';
}

function isDemoResetAllowed(currentDbName) {
  if (!isDemoModeEnabled()) {
    return { allowed: false, reason: 'Demonstration mode is not enabled on this server.' };
  }
  if (isProductionDataProtected()) {
    return { allowed: false, reason: 'Reset blocked: production data protection is active.' };
  }
  if (isProtectedDatabaseName(currentDbName)) {
    return {
      allowed: false,
      reason: `Reset blocked: database '${currentDbName || 'unknown'}' is protected and cannot be reset.`
    };
  }
  if (process.env.ALLOW_DEMO_RESET !== 'true') {
    return { allowed: false, reason: 'Demonstration reset is not enabled (ALLOW_DEMO_RESET is not true).' };
  }
  const allowedDemoDb = process.env.DEMO_DATASET_DB && process.env.DEMO_DATASET_DB.trim();
  if (!allowedDemoDb) {
    return {
      allowed: false,
      reason: 'Reset blocked: active database is not explicitly designated in DEMO_DATASET_DB.'
    };
  }
  if (isProtectedDatabaseName(allowedDemoDb)) {
    return {
      allowed: false,
      reason: `Reset blocked: DEMO_DATASET_DB cannot target protected database '${allowedDemoDb}'.`
    };
  }
  if (currentDbName !== allowedDemoDb) {
    return {
      allowed: false,
      reason: 'Reset blocked: active database is not explicitly designated in DEMO_DATASET_DB.'
    };
  }
  return { allowed: true, reason: '' };
}

module.exports = {
  PROTECTED_PRODUCTION_DATABASES,
  isProtectedDatabaseName,
  isDemoModeEnabled,
  isPublicDemoGuardSatisfied,
  verifyDemoAccessKey,
  isProductionDataProtected,
  isDemoResetAllowed
};
