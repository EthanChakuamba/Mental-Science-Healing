'use strict';

const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');
const { redeemVoucher } = require('../services/voucher.service');

const router = express.Router();
router.use(authenticate);

/**
 * POST /api/vouchers/redeem {code}
 * The Herb Buyer unlock mechanism: unique alphanumeric code printed on
 * physical herbal packaging, or the QR that encodes it.
 */
router.post(
  '/redeem',
  asyncHandler(async (req, res) => {
    const result = await redeemVoucher(req.user.id, req.body?.code);
    res.json({ unlocked: true, ...result });
  })
);

module.exports = router;
