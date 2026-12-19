'use strict';

const jwt = require('../utils/jwt');
const env = require('../config/env');
const { query } = require('../config/db');
const { tierAtLeast, TIER_LABELS } = require('../utils/tiers');
const { ApiError, asyncHandler } = require('./error');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  if (req.query && typeof req.query.token === 'string') return req.query.token;
  return null;
}

/**
 * Full authentication. Loads a fresh user row on every request so tier
 * changes and expirations apply immediately, and lazily downgrades any
 * expired tier back to 'free'.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new ApiError(401, 'Authentication required. Please sign in.', 'UNAUTHENTICATED');
  }
  const payload = jwt.verify(token, env.jwtSecret);
  if (!payload || payload.type !== 'access') {
    throw new ApiError(401, 'Session expired or invalid. Please sign in again.', 'TOKEN_INVALID');
  }

  const { rows } = await query(
    `SELECT id, name, email, phone, age, height_cm, starting_weight_kg, current_weight_kg,
            access_tier, tier_expiry_date, protocol_level, is_gentle_mode, role, token_version
       FROM users WHERE id = $1 LIMIT 1`,
    [payload.sub]
  );
  const user = rows[0];
  if (!user) throw new ApiError(401, 'Account no longer exists.', 'TOKEN_INVALID');
  if ((payload.tv || 0) !== user.token_version) {
    throw new ApiError(401, 'Session revoked. Please sign in again.', 'TOKEN_REVOKED');
  }

  // Lazy downgrade: an expired herb_buyer / premium tier silently reverts to free.
  if (user.access_tier !== 'free' && user.tier_expiry_date && new Date(user.tier_expiry_date) <= new Date()) {
    await query(
      `UPDATE users SET access_tier = 'free', tier_expiry_date = NULL, updated_at = now() WHERE id = $1`,
      [user.id]
    );
    user.access_tier = 'free';
    user.tier_expiry_date = null;
  }

  req.user = user;
  next();
});

/** Attaches req.user when a valid token is present; never rejects. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtSecret);
    if (!payload || payload.type !== 'access') return next();
    const { rows } = await query(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [payload.sub]);
    if (rows[0]) req.user = rows[0];
    next();
  } catch {
    next();
  }
});

/** RBAC: require a minimum access tier (free < herb_buyer < premium). */
function requireTier(minTier) {
  return (req, res, next) => {
    if (!req.user) throw new ApiError(401, 'Authentication required.', 'UNAUTHENTICATED');
    if (!tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, minTier)) {
      throw new ApiError(403, `This feature requires the ${TIER_LABELS[minTier]} tier or higher.`, 'TIER_REQUIRED', {
        requiredTier: minTier,
        currentTier: req.user.access_tier,
      });
    }
    next();
  };
}

/** RBAC: require an admin-portal role. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw new ApiError(401, 'Authentication required.', 'UNAUTHENTICATED');
    if (!roles.includes(req.user.role)) {
      throw new ApiError(403, 'You do not have permission to perform this action.', 'FORBIDDEN', {
        requiredRoles: roles,
      });
    }
    next();
  };
}

/** Guard for paid audio files: a short-lived signed media token (or admin auth) is required. */
const requireMediaToken = (req, res, next) => {
  const token = (req.query && req.query.token) || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const payload = jwt.verify(String(token || ''), env.mediaTokenSecret);
  if (!payload || payload.type !== 'media') {
    throw new ApiError(403, 'This audio file requires an active session with the required tier. Open the app to stream it.', 'MEDIA_FORBIDDEN');
  }
  req.media = payload;
  next();
};

module.exports = { authenticate, optionalAuth, requireTier, requireRole, requireMediaToken, extractToken };
