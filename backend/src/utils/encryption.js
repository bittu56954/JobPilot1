const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Returns a 32-byte Buffer key derived from process.env.ENCRYPTION_KEY or process.env.JWT_SECRET
 */
function getDerivedKey() {
  const secret = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || 'jobpilot_default_fallback_secret_32bytes!';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

/**
 * Encrypt plaintext string to encrypted format (iv:ciphertext:authTag in hex)
 */
function encrypt(text) {
  if (!text) return '';
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getDerivedKey(), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${encrypted}:${authTag}`;
}

/**
 * Decrypt ciphertext formatted as (iv:ciphertext:authTag in hex)
 */
function decrypt(encryptedText) {
  if (!encryptedText) return '';
  try {
    const parts = encryptedText.split(':');
    if (parts.length !== 3) return '';
    const [ivHex, ciphertextHex, authTagHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, getDerivedKey(), iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(ciphertextHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    console.error('[Encryption] Decryption failed:', err.message);
    return '';
  }
}

/**
 * Mask an API key for safe display (e.g., gh_k••••••••1234)
 */
function maskApiKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return key.slice(0, 4) + '••••••••' + key.slice(-4);
}

module.exports = {
  encrypt,
  decrypt,
  maskApiKey,
};
