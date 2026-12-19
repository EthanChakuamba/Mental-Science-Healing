'use strict';

const crypto = require('crypto');
const { query, withTransaction } = require('../config/db');
const { ApiError } = require('../middleware/error');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion on printed packaging

function generateVoucherCode(prefix = 'HERB-2026') {
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return `${prefix}-${suffix}`;
}

/**
 * Redeem a package voucher: grants herb_buyer access for the voucher's
 * unlock_days, extended from the later of now or the current expiry.
 */
async function redeemVoucher(userId, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw new ApiError(400, 'Enter the voucher code printed on your herbal package.', 'CODE_REQUIRED');

  return withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM qr_vouchers WHERE code = $1 FOR UPDATE', [code]);
    const voucher = rows[0];
    if (!voucher) {
      throw new ApiError(404, 'That code was not found. Check the package and try again, or contact your dispensary.', 'CODE_NOT_FOUND');
    }
    if (voucher.is_redeemed) {
      if (voucher.redeemed_by_user_id === userId) {
        throw new ApiError(409, 'You have already redeemed this code - your access is active.', 'ALREADY_REDEEMED_SELF');
      }
      throw new ApiError(409, 'This code has already been used. Each package code can be redeemed once.', 'ALREADY_REDEEMED');
    }

    const { rows: claimed } = await client.query(
      `UPDATE qr_vouchers
          SET is_redeemed = TRUE, redeemed_by_user_id = $2, redeemed_at = now()
        WHERE id = $1 AND is_redeemed = FALSE
        RETURNING *`,
      [voucher.id, userId]
    );
    const claimedVoucher = claimed[0];

    const { rows: userRows } = await client.query(
      'SELECT access_tier, tier_expiry_date FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    const user = userRows[0];
    const base =
      user.access_tier === 'herb_buyer' && user.tier_expiry_date && new Date(user.tier_expiry_date) > new Date()
        ? new Date(user.tier_expiry_date)
        : new Date();
    const expiresAt = new Date(base.getTime() + voucher.unlock_days * 24 * 60 * 60 * 1000);

    await client.query(
      `UPDATE users
          SET access_tier = 'herb_buyer',
              tier_expiry_date = $2,
              updated_at = now()
        WHERE id = $1`,
      [userId, expiresAt.toISOString()]
    );

    let herb = null;
    if (claimedVoucher.herb_id) {
      const { rows: herbRows } = await client.query(
        'SELECT id, lookup_code, common_name, botanical_name, category FROM herbs WHERE id = $1',
        [claimedVoucher.herb_id]
      );
      herb = herbRows[0] || null;
    }

    return {
      voucher: {
        code: claimedVoucher.code,
        unlockDays: claimedVoucher.unlock_days,
        batchLabel: claimedVoucher.batch_label,
      },
      herb,
      tier: 'herb_buyer',
      expiresAt: expiresAt.toISOString(),
    };
  });
}

module.exports = { generateVoucherCode, redeemVoucher };
