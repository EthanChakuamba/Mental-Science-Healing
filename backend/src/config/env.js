'use strict';

const path = require('path');
require('../utils/dotenv').loadEnvFile();

const bool = (v, d = false) => {
  if (v === undefined || v === null || v === '') return d;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

const env = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: (process.env.NODE_ENV || 'development') === 'production',

  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/mucusless',

  jwtSecret: process.env.JWT_SECRET || 'dev-only-access-secret-change-in-production',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-only-refresh-secret-change-in-production',
  mediaTokenSecret: process.env.MEDIA_TOKEN_SECRET || 'dev-only-media-secret-change-in-production',
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '12h',
  refreshTokenTtl: process.env.REFRESH_TOKEN_TTL || '90d',
  mediaTokenTtl: process.env.MEDIA_TOKEN_TTL || '2h',

  webOrigins: (process.env.WEB_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  uploadDir: path.isAbsolute(process.env.UPLOAD_DIR || 'uploads')
    ? process.env.UPLOAD_DIR
    : path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads'),

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    currency: (process.env.STRIPE_CURRENCY || 'usd').toLowerCase(),
    apiBase: 'https://api.stripe.com/v1',
  },

  paynow: {
    integrationId: process.env.PAYNOW_INTEGRATION_ID || '',
    integrationKey: process.env.PAYNOW_INTEGRATION_KEY || '',
    baseUrl: process.env.PAYNOW_BASE_URL || 'https://www.paynow.co.zw',
  },

  google: {
    serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
    privateKey: (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    packageName: process.env.ANDROID_PACKAGE_NAME || 'app.mucusless.healing',
  },

  apple: {
    sharedSecret: process.env.APPLE_SHARED_SECRET || '',
    bundleId: process.env.APPLE_BUNDLE_ID || 'app.mucusless.healing',
    verifyUrl: 'https://buy.itunes.apple.com/verifyReceipt',
    sandboxVerifyUrl: 'https://sandbox.itunes.apple.com/verifyReceipt',
  },

  publicApiUrl: process.env.PUBLIC_API_URL || 'http://localhost:4000',
};

env.hasStripe = Boolean(env.stripe.secretKey);
env.hasPaynow = Boolean(env.paynow.integrationId && env.paynow.integrationKey);
env.hasGoogle = Boolean(env.google.serviceAccountEmail && env.google.privateKey);
env.hasApple = Boolean(env.apple.sharedSecret);

if (env.isProd) {
  const devSecrets = [env.jwtSecret, env.jwtRefreshSecret, env.mediaTokenSecret];
  if (devSecrets.some((s) => s.includes('dev-only'))) {
    // Fail fast in production rather than running with known dev secrets.
    throw new Error('Refusing to start in production with default JWT secrets. Set JWT_SECRET, JWT_REFRESH_SECRET and MEDIA_TOKEN_SECRET.');
  }
}

module.exports = env;
