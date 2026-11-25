/**
 * JobPilot AI - Centralized Environment & Security Validator
 * Validates essential production configuration at server startup.
 * Halts boot immediately with non-sensitive errors if invalid.
 */

const KNOWN_INSECURE_SECRETS = new Set([
  'super_secret_jwt_key_jobpilot_ai_2026_secure',
  'secret',
  'jwtsecret',
  'changeme',
  '12345678',
  'default_secret',
]);

function validateEnv() {
  const isProduction = process.env.NODE_ENV === 'production';
  const errors = [];

  // 1. MONGODB_URI validation
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri || typeof mongoUri !== 'string' || mongoUri.trim() === '') {
    errors.push('MONGODB_URI is required and cannot be empty.');
  } else if (!mongoUri.startsWith('mongodb://') && !mongoUri.startsWith('mongodb+srv://')) {
    errors.push('MONGODB_URI format is invalid. Must start with "mongodb://" or "mongodb+srv://".');
  }

  // 2. JWT_SECRET validation
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || typeof jwtSecret !== 'string' || jwtSecret.trim() === '') {
    errors.push('JWT_SECRET is required and cannot be empty.');
  } else {
    const trimmedSecret = jwtSecret.trim();
    if (KNOWN_INSECURE_SECRETS.has(trimmedSecret)) {
      errors.push('JWT_SECRET cannot use a known default or insecure fallback secret.');
    }
    // Strict length requirements: at least 32 characters in production, at least 16 in development
    const minLength = isProduction ? 32 : 16;
    if (trimmedSecret.length < minLength) {
      errors.push(`JWT_SECRET must be at least ${minLength} characters long (current length: ${trimmedSecret.length}).`);
    }
  }

  // 3. CLIENT_URL validation
  const clientUrl = process.env.CLIENT_URL;
  if (!clientUrl || typeof clientUrl !== 'string' || clientUrl.trim() === '') {
    errors.push('CLIENT_URL is required and cannot be empty.');
  } else {
    try {
      const parsed = new URL(clientUrl);
      if (isProduction && parsed.protocol !== 'https:' && !parsed.hostname.includes('localhost')) {
        errors.push('CLIENT_URL in production must use the HTTPS protocol.');
      }
    } catch {
      errors.push('CLIENT_URL format is invalid. Must be a valid URL.');
    }
  }

  // 4. PORT validation
  if (process.env.PORT) {
    const portNum = Number(process.env.PORT);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      errors.push('PORT must be a valid integer between 1 and 65535.');
    }
  }

  // 5. BILLING_ENABLED validation
  if (process.env.BILLING_ENABLED === 'true') {
    if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
      errors.push('When BILLING_ENABLED=true, STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are required.');
    }
  }

  // 6. RESUME_STORAGE_TYPE validation
  const storageType = (process.env.RESUME_STORAGE_TYPE || 'local').toLowerCase();
  if (storageType === 's3') {
    if (!process.env.AWS_S3_BUCKET || process.env.AWS_S3_BUCKET.trim() === '') {
      errors.push('When RESUME_STORAGE_TYPE=s3, AWS_S3_BUCKET is required.');
    }
  }

  if (errors.length > 0) {
    const header = '=====================================================\n[FATAL CONFIGURATION ERROR] Server Startup Aborted:\n';
    const body = errors.map((err, i) => `  ${i + 1}. ${err}`).join('\n');
    const footer = '\n=====================================================';
    const message = `${header}${body}${footer}`;
    console.error(message);
    throw new Error('Environment configuration validation failed.');
  }

  return {
    valid: true,
    environment: process.env.NODE_ENV || 'development',
  };
}

/**
 * Returns the validated JWT Secret for token signing and verification.
 * Throws an error if unset or invalid.
 */
function getValidatedJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || typeof secret !== 'string') {
    throw new Error('JWT_SECRET is missing or not configured.');
  }
  const trimmed = secret.trim();
  if (KNOWN_INSECURE_SECRETS.has(trimmed)) {
    throw new Error('Insecure JWT_SECRET detected.');
  }
  return trimmed;
}

module.exports = {
  validateEnv,
  getValidatedJwtSecret,
  KNOWN_INSECURE_SECRETS,
};
