'use strict';

const express = require('express');
const { query } = require('../config/db');
const { hashPassword, verifyPassword } = require('../utils/password');
const jwt = require('../utils/jwt');
const env = require('../config/env');
const { authenticate } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { ApiError, asyncHandler } = require('../middleware/error');

const router = express.Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, name: 'auth' });

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    age: row.age,
    heightCm: row.height_cm !== null ? Number(row.height_cm) : null,
    startingWeightKg: row.starting_weight_kg !== null ? Number(row.starting_weight_kg) : null,
    currentWeightKg: row.current_weight_kg !== null ? Number(row.current_weight_kg) : null,
    accessTier: row.access_tier,
    tierExpiryDate: row.tier_expiry_date,
    protocolLevel: row.protocol_level,
    isGentleMode: row.is_gentle_mode,
    role: row.role,
  };
}

function issueTokens(user) {
  const base = { sub: user.id, role: user.role, tier: user.access_tier, tv: user.token_version };
  return {
    token: jwt.sign({ ...base, type: 'access' }, env.jwtSecret, env.accessTokenTtl),
    refreshToken: jwt.sign({ ...base, type: 'refresh' }, env.jwtRefreshSecret, env.refreshTokenTtl),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/auth/register */
router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const phone = req.body?.phone ? String(req.body.phone).trim() : null;

    if (name.length < 2) throw new ApiError(400, 'Please enter your name.', 'VALIDATION');
    if (!EMAIL_RE.test(email)) throw new ApiError(400, 'Please enter a valid email address.', 'VALIDATION');
    if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters.', 'VALIDATION');

    const { rows: existing } = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.length) throw new ApiError(409, 'An account with this email already exists. Try signing in.', 'EMAIL_TAKEN');

    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, email, hashPassword(password), phone]
    );
    const user = rows[0];
    res.status(201).json({ ...issueTokens(user), user: publicUser(user) });
  })
);

/** POST /api/auth/login */
router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
    const user = rows[0];
    // Constant-shape failure response to avoid account enumeration.
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new ApiError(401, 'Email or password is incorrect.', 'BAD_CREDENTIALS');
    }
    res.json({ ...issueTokens(user), user: publicUser(user) });
  })
);

/** POST /api/auth/refresh - rotates both tokens. */
router.post(
  '/refresh',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 60, name: 'refresh' }),
  asyncHandler(async (req, res) => {
    const refreshToken = String(req.body?.refreshToken || '');
    const payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
    if (!payload || payload.type !== 'refresh') {
      throw new ApiError(401, 'Session expired. Please sign in again.', 'TOKEN_INVALID');
    }
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [payload.sub]);
    const user = rows[0];
    if (!user || (payload.tv || 0) !== user.token_version) {
      throw new ApiError(401, 'Session revoked. Please sign in again.', 'TOKEN_REVOKED');
    }
    res.json({ ...issueTokens(user), user: publicUser(user) });
  })
);

/** GET /api/auth/me */
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM user_health_flags WHERE user_id = $1', [req.user.id]);
    res.json({
      user: publicUser(req.user),
      healthFlags: rows[0] || null,
      onboardingComplete: Boolean(req.user.height_cm && rows[0]),
    });
  })
);

/** POST /api/auth/logout {everywhere?: boolean} */
router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.body?.everywhere) {
      await query('UPDATE users SET token_version = token_version + 1, updated_at = now() WHERE id = $1', [req.user.id]);
    }
    res.json({ ok: true, message: 'Signed out. Delete the stored tokens on this device as well.' });
  })
);

module.exports = router;
