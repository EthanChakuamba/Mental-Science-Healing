'use strict';

const express = require('express');
const { query } = require('../config/db');
const { authenticate, requireTier } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');

const router = express.Router();
router.use(authenticate);
// Direct Healer Q&A is an Inner Circle (premium) feature.
router.use(requireTier('premium'));

/** POST /api/healer/messages {question} */
router.post(
  '/messages',
  asyncHandler(async (req, res) => {
    const question = String(req.body?.question || '').trim();
    if (question.length < 10) {
      throw new ApiError(400, 'Please write at least a sentence so the healer can help properly.', 'VALIDATION');
    }
    if (question.length > 2000) {
      throw new ApiError(400, 'Please keep questions under 2000 characters.', 'VALIDATION');
    }
    const { rows } = await query(
      `INSERT INTO healer_messages (user_id, question) VALUES ($1, $2) RETURNING id, status, created_at`,
      [req.user.id, question]
    );
    res.status(201).json({
      message: { id: rows[0].id, question, reply: null, status: rows[0].status, createdAt: rows[0].created_at },
      note: "Your question is in the healer's inbox. Replies usually arrive within 48 hours.",
    });
  })
);

/** GET /api/healer/messages - the user's own thread(s). */
router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, question, reply, status, created_at, replied_at
         FROM healer_messages WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({ messages: rows });
  })
);

module.exports = router;
