'use strict';

const express = require('express');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const { tierAtLeast } = require('../utils/tiers');

const router = express.Router();
router.use(authenticate);

/**
 * POST /api/scan {code}
 * Universal resolver for QR scans: package vouchers grant Herb Buyer access;
 * herb lookup codes open the dispensary profile. Always resolvable for every
 * tier (Free users need to scan their first package voucher to unlock).
 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) throw new ApiError(400, 'Scan or type a code first.', 'CODE_REQUIRED');

    const voucherRows = await query('SELECT * FROM qr_vouchers WHERE code = $1', [code]);
    const voucher = voucherRows.rows[0];
    if (voucher) {
      let herb = null;
      if (voucher.herb_id) {
        const { rows } = await query(
          'SELECT id, lookup_code, common_name, botanical_name, category FROM herbs WHERE id = $1',
          [voucher.herb_id]
        );
        herb = rows[0] || null;
      }
      return res.json({
        type: 'voucher',
        code: voucher.code,
        unlockDays: voucher.unlock_days,
        herb,
        canRedeem: !voucher.is_redeemed,
        alreadyRedeemedByMe: voucher.is_redeemed && voucher.redeemed_by_user_id === req.user.id,
        alreadyRedeemedByOther: voucher.is_redeemed && voucher.redeemed_by_user_id !== req.user.id,
      });
    }

    const herbRows = await query(
      `SELECT id, lookup_code, common_name, botanical_name, category, contraindication_tags
         FROM herbs WHERE lookup_code = $1 AND is_active = TRUE`,
      [code]
    );
    const herb = herbRows.rows[0];
    if (herb) {
      const unlocked = tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, 'herb_buyer');
      return res.json({
        type: 'herb',
        herb: {
          id: herb.id,
          lookupCode: herb.lookup_code,
          commonName: herb.common_name,
          botanicalName: herb.botanical_name,
          category: herb.category,
        },
        locked: !unlocked,
      });
    }

    throw new ApiError(404, 'That code did not match any package voucher or dispensary herb.', 'CODE_NOT_FOUND');
  })
);

module.exports = router;
