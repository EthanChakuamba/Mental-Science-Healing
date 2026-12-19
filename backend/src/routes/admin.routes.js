'use strict';

const express = require('express');
const QRCode = require('qrcode');
const { query } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const { generateVoucherCode } = require('../services/voucher.service');
const { sendCsv } = require('../utils/csv');

const router = express.Router();
router.use(authenticate, requireRole('admin', 'healer'));

/** GET /api/admin/stats - dashboard overview. */
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [tierRows, userRows, subRows, revenueRows, dayRows, msgRows, voucherRows, paymentRows] = await Promise.all([
      query(`SELECT access_tier, COUNT(*)::int AS count FROM users WHERE role = 'user' GROUP BY access_tier`),
      query(`SELECT COUNT(*)::int AS total FROM users WHERE role = 'user'`),
      query(`SELECT COUNT(*)::int AS active FROM subscriptions WHERE status = 'active' AND expires_at > now()`),
      query(`SELECT COALESCE(SUM(amount), 0)::float AS total FROM subscriptions WHERE status = 'active' AND created_at > now() - interval '30 days'`),
      query(
        `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS payments, COALESCE(SUM(amount), 0)::float AS amount
           FROM subscriptions
          WHERE status IN ('active', 'cancelled') AND created_at > now() - interval '14 days'
          GROUP BY 1 ORDER BY 1`
      ),
      query(`SELECT COUNT(*)::int AS pending FROM healer_messages WHERE status = 'pending'`),
      query(`SELECT COUNT(*)::int AS issued, COUNT(*) FILTER (WHERE is_redeemed)::int AS redeemed FROM qr_vouchers`),
      query(
        `SELECT s.created_at, s.plan, s.provider, s.provider_reference, s.status, s.amount, s.currency, u.email
           FROM subscriptions s LEFT JOIN users u ON u.id = s.user_id
          ORDER BY s.created_at DESC LIMIT 10`
      ),
    ]);

    const usersByTier = { free: 0, herb_buyer: 0, premium: 0 };
    for (const row of tierRows.rows) usersByTier[row.access_tier] = row.count;

    res.json({
      usersByTier,
      totalUsers: userRows.rows[0].total,
      activeSubscriptions: subRows.rows[0].active,
      revenueLast30Days: revenueRows.rows[0].total,
      revenueByDay: dayRows.rows,
      pendingMessages: msgRows.rows[0].pending,
      vouchers: voucherRows.rows[0],
      payments: paymentRows.rows,
    });
  })
);

/** GET /api/admin/users?search=&tier=&limit=&offset= */
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || '').trim();
    const tier = String(req.query.tier || '').trim();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const where = [`role = 'user'`];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`);
    }
    if (['free', 'herb_buyer', 'premium'].includes(tier)) {
      params.push(tier);
      where.push(`access_tier = $${params.length}`);
    }
    const whereSql = where.join(' AND ');

    const { rows } = await query(
      `SELECT id, name, email, phone, age, access_tier, tier_expiry_date, is_gentle_mode, protocol_level, created_at
         FROM users WHERE ${whereSql}
        ORDER BY created_at DESC
        LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const { rows: countRows } = await query(`SELECT COUNT(*)::int AS total FROM users WHERE ${whereSql}`, params);
    res.json({ users: rows, total: countRows[0].total, limit, offset });
  })
);

/** GET /api/admin/users/:id - detail incl. health flags and latest vitality. */
router.get(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    const user = rows[0];
    if (!user) throw new ApiError(404, 'User not found.', 'NOT_FOUND');
    const { rows: flags } = await query('SELECT * FROM user_health_flags WHERE user_id = $1', [user.id]);
    const { rows: logs } = await query(
      'SELECT date, weight_kg, bmi, calculated_vitality FROM vitality_logs WHERE user_id = $1 ORDER BY date DESC LIMIT 10',
      [user.id]
    );
    delete user.password_hash;
    delete user.token_version;
    res.json({ user, healthFlags: flags[0] || null, recentVitality: logs });
  })
);

/** PATCH /api/admin/users/:id/tier {accessTier, days} - grant/revoke access manually. */
router.patch(
  '/users/:id/tier',
  asyncHandler(async (req, res) => {
    const tier = String(req.body?.accessTier || '');
    if (!['free', 'herb_buyer', 'premium'].includes(tier)) {
      throw new ApiError(400, 'accessTier must be free, herb_buyer or premium.', 'VALIDATION');
    }
    const days = tier === 'free' ? 0 : Math.max(1, Math.min(3650, Number(req.body?.days) || 30));
    const { rows } = await query('SELECT access_tier, tier_expiry_date FROM users WHERE id = $1', [req.params.id]);
    if (!rows.length) throw new ApiError(404, 'User not found.', 'NOT_FOUND');

    if (tier === 'free') {
      await query(`UPDATE users SET access_tier = 'free', tier_expiry_date = NULL, updated_at = now() WHERE id = $1`, [req.params.id]);
      return res.json({ accessTier: 'free', tierExpiryDate: null });
    }
    const base =
      rows[0].access_tier === tier && rows[0].tier_expiry_date && new Date(rows[0].tier_expiry_date) > new Date()
        ? new Date(rows[0].tier_expiry_date)
        : new Date();
    const expiresAt = new Date(base.getTime() + days * 24 * 3600 * 1000);
    await query('UPDATE users SET access_tier = $2, tier_expiry_date = $3, updated_at = now() WHERE id = $1', [
      req.params.id,
      tier,
      expiresAt.toISOString(),
    ]);
    res.json({ accessTier: tier, tierExpiryDate: expiresAt.toISOString() });
  })
);

/** POST /api/admin/vouchers/generate {count, herbId?, unlockDays, batchLabel} */
router.post(
  '/vouchers/generate',
  asyncHandler(async (req, res) => {
    const count = Math.max(1, Math.min(500, Number(req.body?.count) || 1));
    const herbId = req.body?.herbId || null;
    const unlockDays = Math.max(1, Math.min(3650, Number(req.body?.unlockDays) || 30));
    const batchLabel = String(req.body?.batchLabel || 'general').trim().slice(0, 60);

    if (herbId) {
      const { rows } = await query('SELECT id FROM herbs WHERE id = $1', [herbId]);
      if (!rows.length) throw new ApiError(400, 'Unknown herbId.', 'VALIDATION');
    }

    const created = [];
    for (let i = 0; i < count; i += 1) {
      // Retry a few times on the (astronomically unlikely) code collision.
      let code = null;
      for (let attempt = 0; attempt < 5 && !code; attempt += 1) {
        const candidate = generateVoucherCode();
        const { rows } = await query('SELECT id FROM qr_vouchers WHERE code = $1', [candidate]);
        if (!rows.length) code = candidate;
      }
      if (!code) throw new ApiError(500, 'Could not generate a unique code.', 'CODE_COLLISION');
      const { rows } = await query(
        `INSERT INTO qr_vouchers (code, herb_id, unlock_days, batch_label)
         VALUES ($1, $2, $3, $4) RETURNING id, code, unlock_days, batch_label, created_at`,
        [code, herbId, unlockDays, batchLabel]
      );
      created.push(rows[0]);
    }

    // Render printable QR PNGs (the QR encodes the raw code - the app resolves it).
    const withQr = await Promise.all(
      created.map(async (v) => ({
        ...v,
        qrPngDataUrl: await QRCode.toDataURL(v.code, { width: 320, margin: 2, color: { dark: '#1B3B2B', light: '#F5F2EB' } }),
      }))
    );
    res.status(201).json({ vouchers: withQr });
  })
);

/** GET /api/admin/vouchers?batch=&redeemed=&limit=&offset= */
router.get(
  '/vouchers',
  asyncHandler(async (req, res) => {
    const where = ['TRUE'];
    const params = [];
    if (req.query.batch) {
      params.push(String(req.query.batch));
      where.push(`v.batch_label = $${params.length}`);
    }
    if (req.query.redeemed === 'true' || req.query.redeemed === 'false') {
      params.push(req.query.redeemed === 'true');
      where.push(`v.is_redeemed = $${params.length}`);
    }
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 50));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const { rows } = await query(
      `SELECT v.id, v.code, v.unlock_days, v.batch_label, v.is_redeemed, v.redeemed_at,
              v.created_at, h.common_name AS herb_name, u.email AS redeemed_by_email
         FROM qr_vouchers v
         LEFT JOIN herbs h ON h.id = v.herb_id
         LEFT JOIN users u ON u.id = v.redeemed_by_user_id
        WHERE ${where.join(' AND ')}
        ORDER BY v.created_at DESC
        LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const { rows: countRows } = await query(`SELECT COUNT(*)::int AS total FROM qr_vouchers v WHERE ${where.join(' AND ')}`, params);
    res.json({ vouchers: rows, total: countRows[0].total, limit, offset });
  })
);

/** GET /api/admin/export/users.csv */
router.get(
  '/export/users.csv',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT name, email, phone, access_tier, tier_expiry_date, is_gentle_mode, protocol_level, created_at
         FROM users ORDER BY created_at DESC`
    );
    sendCsv(res, 'mucusless-users.csv', ['Name', 'Email', 'Phone', 'Tier', 'TierExpiry', 'GentleMode', 'ProtocolLevel', 'Joined'],
      rows.map((r) => [r.name, r.email, r.phone, r.access_tier, r.tier_expiry_date, r.is_gentle_mode, r.protocol_level, r.created_at]));
  })
);

/** GET /api/admin/export/payments.csv */
router.get(
  '/export/payments.csv',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT s.created_at, u.email, s.plan, s.provider, s.provider_reference, s.status, s.amount, s.currency, s.starts_at, s.expires_at
         FROM subscriptions s LEFT JOIN users u ON u.id = s.user_id
        ORDER BY s.created_at DESC`
    );
    sendCsv(res, 'mucusless-payments.csv',
      ['Date', 'UserEmail', 'Plan', 'Provider', 'Reference', 'Status', 'Amount', 'Currency', 'StartsAt', 'ExpiresAt'],
      rows.map((r) => [r.created_at, r.email, r.plan, r.provider, r.provider_reference, r.status, r.amount, r.currency, r.starts_at, r.expires_at]));
  })
);

/** GET /api/admin/export/vouchers.csv */
router.get(
  '/export/vouchers.csv',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT v.code, v.batch_label, v.unlock_days, v.is_redeemed, v.redeemed_at, h.common_name AS herb_name, u.email AS redeemed_by
         FROM qr_vouchers v
         LEFT JOIN herbs h ON h.id = v.herb_id
         LEFT JOIN users u ON u.id = v.redeemed_by_user_id
        ORDER BY v.created_at DESC`
    );
    sendCsv(res, 'mucusless-vouchers.csv',
      ['Code', 'Batch', 'UnlockDays', 'Redeemed', 'RedeemedAt', 'Herb', 'RedeemedBy'],
      rows.map((r) => [r.code, r.batch_label, r.unlock_days, r.is_redeemed, r.redeemed_at, r.herb_name, r.redeemed_by]));
  })
);

module.exports = router;
