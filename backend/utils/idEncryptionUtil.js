const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;

function getSecretKey() {
  const keySource = process.env.GATEPASS_ID_KEY;
  if (!keySource || !keySource.trim()) {
    throw new Error("Missing required environment variable 'GATEPASS_ID_KEY' for ID encryption.");
  }
  return crypto.createHash('sha256').update(keySource.trim(), 'utf8').digest();
}

function validateEncryptionConfig() {
  getSecretKey();
}

function encrypt(plainText) {
  if (!plainText || !String(plainText).trim()) {
    return plainText;
  }
  const key = getSecretKey();
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText).trim(), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, encrypted, authTag]);
  return `ENC:${combined.toString('base64')}`;
}

function createDecryptionError() {
  const err = new Error('Failed to decrypt protected ID proof record.');
  err.statusCode = 500;
  err.code = 'ID_DECRYPTION_FAILED';
  return err;
}

function decrypt(cipherText) {
  if (!cipherText || !String(cipherText).trim()) {
    return cipherText;
  }
  const value = String(cipherText);
  if (!value.startsWith('ENC:')) {
    return value;
  }

  let combined;
  try {
    const key = getSecretKey();
    combined = Buffer.from(value.slice(4), 'base64');
    if (combined.length <= IV_LENGTH_BYTES + AUTH_TAG_LENGTH_BYTES) {
      console.error('[Encryption Error] Malformed encrypted ID proof payload.');
      throw createDecryptionError();
    }

    const iv = combined.subarray(0, IV_LENGTH_BYTES);
    const authTag = combined.subarray(combined.length - AUTH_TAG_LENGTH_BYTES);
    const encrypted = combined.subarray(IV_LENGTH_BYTES, combined.length - AUTH_TAG_LENGTH_BYTES);

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    if (err && err.code === 'ID_DECRYPTION_FAILED') {
      throw err;
    }
    console.error('[Encryption Error] ID proof decryption or authentication verification failed.');
    throw createDecryptionError();
  }
}

function mask(idNumber) {
  const plain = decrypt(idNumber);
  if (!plain || !String(plain).trim()) return '-';
  const str = String(plain).trim();
  if (str.length <= 4) return '****';
  return `****${str.slice(-4)}`;
}

module.exports = {
  validateEncryptionConfig,
  encrypt,
  decrypt,
  mask
};
