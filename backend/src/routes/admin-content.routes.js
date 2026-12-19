'use strict';

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { query } = require('../config/db');
const env = require('../config/env');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');

const router = express.Router();
router.use(authenticate, requireRole('admin', 'healer'));

// ---------------------------------------------------------------------------
// Upload handling: MP3 audio and cover art land in backend/uploads/<kind>/
// ---------------------------------------------------------------------------
function makeStorage(kind) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(env.uploadDir, kind)),
    filename: (req, file, cb) => {
      const ext = (path.extname(file.originalname) || (file.mimetype.includes('audio') ? '.mp3' : '.jpg')).toLowerCase();
      const slug = String(req.body?.title || 'audio')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'upload';
      cb(null, `${slug}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  });
}

const AUDIO_MIME = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/wav', 'audio/x-wav'];
const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'];

const uploadAudio = multer({
  storage: makeStorage('audio'),
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, AUDIO_MIME.includes(file.mimetype)),
});
const uploadCover = multer({
  storage: makeStorage('covers'),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, IMAGE_MIME.includes(file.mimetype)),
});
const uploadAudioWithCover = uploadAudio.fields([{ name: 'audio', maxCount: 1 }, { name: 'cover', maxCount: 1 }]);

function multerGuard(handler) {
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        return next(new ApiError(400, `Upload rejected: ${err.message}`, 'UPLOAD_ERROR'));
      }
      if (err) return next(err);
      return next();
    });
  };
}

const VALID_TIERS = ['free', 'herb_buyer', 'premium'];
const AUDIO_CATEGORIES = ['morning_alignment', 'emotional_clearing', 'evening_sleep', 'mental_science'];

// ---------------------------------------------------------------------------
// HERBS CRUD
// ---------------------------------------------------------------------------
const HERB_FIELDS = [
  'lookup_code', 'common_name', 'botanical_name', 'category', 'description', 'benefits',
  'prep_instructions', 'dosage', 'contraindication_tags', 'is_purgative', 'required_tier', 'is_active',
];
const HERB_CATEGORIES = ['morning_tea', 'evening_herb', 'salad_green', 'nutritional', 'purgative', 'general'];
const CONTRA_TAGS = ['avoid_if_pregnant', 'avoid_if_hypertension', 'avoid_if_diabetes', 'avoid_if_kidney_liver', 'avoid_if_medicated'];

router.get(
  '/herbs',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM herbs ORDER BY common_name');
    res.json({ herbs: rows });
  })
);

function herbPayload(body) {
  const category = String(body.category || 'general');
  if (!HERB_CATEGORIES.includes(category)) throw new ApiError(400, `category must be one of: ${HERB_CATEGORIES.join(', ')}`, 'VALIDATION');
  const requiredTier = VALID_TIERS.includes(body.required_tier) ? body.required_tier : 'herb_buyer';
  const tags = Array.isArray(body.contraindication_tags)
    ? body.contraindication_tags.filter((t) => CONTRA_TAGS.includes(t))
    : [];
  return [
    String(body.lookup_code || '').trim().toUpperCase(),
    String(body.common_name || '').trim(),
    String(body.botanical_name || '').trim(),
    category,
    String(body.description || ''),
    String(body.benefits || ''),
    String(body.prep_instructions || ''),
    String(body.dosage || ''),
    tags,
    Boolean(body.is_purgative),
    requiredTier,
    body.is_active === undefined ? true : Boolean(body.is_active),
  ];
}

router.post(
  '/herbs',
  asyncHandler(async (req, res) => {
    const values = herbPayload(req.body);
    if (!values[0]) throw new ApiError(400, 'lookup_code is required (printed on the QR signage).', 'VALIDATION');
    if (!values[1] || !values[2]) throw new ApiError(400, 'common_name and botanical_name are required.', 'VALIDATION');
    const { rows } = await query(
      `INSERT INTO herbs (${HERB_FIELDS.join(', ')})
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      values
    );
    res.status(201).json({ herb: rows[0] });
  })
);

router.put(
  '/herbs/:id',
  asyncHandler(async (req, res) => {
    const values = herbPayload(req.body);
    const { rows } = await query(
      `UPDATE herbs SET ${HERB_FIELDS.map((f, i) => `${f} = $${i + 2}`).join(', ')}, updated_at = now()
        WHERE id = $1 RETURNING *`,
      [req.params.id, ...values]
    );
    if (!rows.length) throw new ApiError(404, 'Herb not found.', 'NOT_FOUND');
    res.json({ herb: rows[0] });
  })
);

/** DELETE soft-deactivates (keeps vouchers resolving); ?hard=true removes the row. */
router.delete(
  '/herbs/:id',
  asyncHandler(async (req, res) => {
    if (req.query.hard === 'true') {
      await query('DELETE FROM herbs WHERE id = $1', [req.params.id]);
      return res.json({ deleted: true, hard: true });
    }
    await query('UPDATE herbs SET is_active = FALSE, updated_at = now() WHERE id = $1', [req.params.id]);
    res.json({ deleted: true, hard: false });
  })
);

// ---------------------------------------------------------------------------
// AUDIO CMS
// ---------------------------------------------------------------------------
router.get(
  '/audio',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM audio_lessons ORDER BY sort_order, title');
    res.json({ audio: rows });
  })
);

router.post(
  '/audio',
  multerGuard(uploadAudioWithCover),
  asyncHandler(async (req, res) => {
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || '');
    const durationSec = Number(req.body?.durationSec || req.body?.duration_sec);
    const requiredTier = VALID_TIERS.includes(req.body?.requiredTier || req.body?.required_tier)
      ? (req.body.requiredTier || req.body.required_tier)
      : 'premium';
    if (!title) throw new ApiError(400, 'title is required.', 'VALIDATION');
    if (!AUDIO_CATEGORIES.includes(category)) throw new ApiError(400, `category must be one of: ${AUDIO_CATEGORIES.join(', ')}`, 'VALIDATION');
    if (!Number.isFinite(durationSec) || durationSec <= 0) throw new ApiError(400, 'durationSec must be a positive number of seconds.', 'VALIDATION');

    const audioFile = req.files?.audio?.[0];
    const coverFile = req.files?.cover?.[0];
    const audioUrl = audioFile ? `/media/audio/${audioFile.filename}` : String(req.body?.audioUrl || '').trim();
    if (!audioUrl) throw new ApiError(400, 'Upload an MP3 file or provide audioUrl.', 'VALIDATION');
    const coverUrl = coverFile ? `/media/covers/${coverFile.filename}` : null;

    const { rows } = await query(
      `INSERT INTO audio_lessons (title, category, duration_sec, audio_url, cover_url, transcript, required_tier, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [title, category, Math.round(durationSec), audioUrl, coverUrl,
       String(req.body?.transcript || ''), requiredTier, Number(req.body?.sortOrder) || 0]
    );
    res.status(201).json({ audio: rows[0] });
  })
);

router.put(
  '/audio/:id',
  multerGuard(uploadAudioWithCover),
  asyncHandler(async (req, res) => {
    const audioFile = req.files?.audio?.[0];
    const coverFile = req.files?.cover?.[0];
    const { rows: existing } = await query('SELECT * FROM audio_lessons WHERE id = $1', [req.params.id]);
    if (!existing.length) throw new ApiError(404, 'Audio lesson not found.', 'NOT_FOUND');
    const prev = existing[0];

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : prev.title;
    const category = req.body?.category !== undefined ? String(req.body.category) : prev.category;
    const durationSec = req.body?.durationSec !== undefined ? Number(req.body.durationSec) : prev.duration_sec;
    const requiredTier = req.body?.requiredTier !== undefined && VALID_TIERS.includes(req.body.requiredTier)
      ? req.body.requiredTier : prev.required_tier;
    const audioUrl = audioFile ? `/media/audio/${audioFile.filename}` : prev.audio_url;
    const coverUrl = coverFile ? `/media/covers/${coverFile.filename}` : prev.cover_url;
    const transcript = req.body?.transcript !== undefined ? String(req.body.transcript) : prev.transcript;
    const sortOrder = req.body?.sortOrder !== undefined ? Number(req.body.sortOrder) : prev.sort_order;
    const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : prev.is_active;

    const { rows } = await query(
      `UPDATE audio_lessons SET title=$2, category=$3, duration_sec=$4, audio_url=$5, cover_url=$6,
              transcript=$7, required_tier=$8, sort_order=$9, is_active=$10, updated_at = now()
        WHERE id = $1 RETURNING *`,
      [req.params.id, title, category, Math.round(durationSec), audioUrl, coverUrl, transcript, requiredTier, sortOrder, isActive]
    );
    res.json({ audio: rows[0] });
  })
);

router.delete(
  '/audio/:id',
  asyncHandler(async (req, res) => {
    await query('UPDATE audio_lessons SET is_active = FALSE, updated_at = now() WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  })
);

// ---------------------------------------------------------------------------
// WRITTEN LESSONS CMS
// ---------------------------------------------------------------------------
router.get(
  '/lessons',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM written_lessons ORDER BY sort_order, title');
    res.json({ lessons: rows });
  })
);

function lessonPayload(body) {
  const requiredTier = VALID_TIERS.includes(body.required_tier) ? body.required_tier : 'free';
  return [
    String(body.title || '').trim(),
    String(body.slug || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
    String(body.summary || ''),
    String(body.body || ''),
    requiredTier,
    Number(body.sort_order) || 0,
    body.is_active === undefined ? true : Boolean(body.is_active),
  ];
}

router.post(
  '/lessons',
  asyncHandler(async (req, res) => {
    const v = lessonPayload(req.body);
    if (!v[0] || !v[1]) throw new ApiError(400, 'title and slug are required.', 'VALIDATION');
    if (!v[3]) throw new ApiError(400, 'body is required.', 'VALIDATION');
    const { rows } = await query(
      `INSERT INTO written_lessons (title, slug, summary, body, required_tier, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      v
    );
    res.status(201).json({ lesson: rows[0] });
  })
);

router.put(
  '/lessons/:id',
  asyncHandler(async (req, res) => {
    const v = lessonPayload(req.body);
    const { rows } = await query(
      `UPDATE written_lessons SET title=$2, slug=$3, summary=$4, body=$5, required_tier=$6, sort_order=$7, is_active=$8, updated_at = now()
        WHERE id = $1 RETURNING *`,
      [req.params.id, ...v]
    );
    if (!rows.length) throw new ApiError(404, 'Lesson not found.', 'NOT_FOUND');
    res.json({ lesson: rows[0] });
  })
);

router.delete(
  '/lessons/:id',
  asyncHandler(async (req, res) => {
    await query('UPDATE written_lessons SET is_active = FALSE, updated_at = now() WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  })
);

// ---------------------------------------------------------------------------
// DAILY QUOTES CMS
// ---------------------------------------------------------------------------
router.get(
  '/quotes',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM daily_quotes ORDER BY display_date NULLS LAST, quote_text');
    res.json({ quotes: rows });
  })
);

router.post(
  '/quotes',
  asyncHandler(async (req, res) => {
    const quoteText = String(req.body?.quoteText || req.body?.quote_text || '').trim();
    const author = String(req.body?.authorOrTheme || req.body?.author_or_theme || 'Mucusless Path').trim();
    const displayDate = req.body?.displayDate || null;
    if (!quoteText) throw new ApiError(400, 'quoteText is required.', 'VALIDATION');
    const { rows } = await query(
      `INSERT INTO daily_quotes (quote_text, author_or_theme, display_date)
       VALUES ($1, $2, $3) RETURNING *`,
      [quoteText, author, displayDate]
    );
    res.status(201).json({ quote: rows[0] });
  })
);

router.delete(
  '/quotes/:id',
  asyncHandler(async (req, res) => {
    await query('DELETE FROM daily_quotes WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  })
);

// ---------------------------------------------------------------------------
// HEALER INBOX
// ---------------------------------------------------------------------------
router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const status = ['pending', 'answered'].includes(req.query.status) ? req.query.status : null;
    const { rows } = await query(
      `SELECT m.*, u.name AS user_name, u.email AS user_email, u.access_tier AS user_tier
         FROM healer_messages m LEFT JOIN users u ON u.id = m.user_id
        WHERE ($1::text IS NULL OR m.status = $1)
        ORDER BY m.created_at DESC LIMIT 200`,
      [status]
    );
    res.json({ messages: rows });
  })
);

router.post(
  '/messages/:id/reply',
  asyncHandler(async (req, res) => {
    const reply = String(req.body?.reply || '').trim();
    if (!reply) throw new ApiError(400, 'Reply text is required.', 'VALIDATION');
    const { rows } = await query(
      `UPDATE healer_messages SET reply = $2, status = 'answered', replied_at = now()
        WHERE id = $1 RETURNING *`,
      [req.params.id, reply]
    );
    if (!rows.length) throw new ApiError(404, 'Message not found.', 'NOT_FOUND');
    res.json({ message: rows[0] });
  })
);

// ---------------------------------------------------------------------------
// SETTINGS (pricing, notices, defaults)
// ---------------------------------------------------------------------------
router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT key, value, updated_at FROM app_settings ORDER BY key');
    res.json({ settings: rows });
  })
);

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const entries = Object.entries(req.body?.settings || {});
    if (!entries.length) throw new ApiError(400, 'Provide a settings object, e.g. {"settings": {"pricing": {...}}}.', 'VALIDATION');
    const updated = [];
    for (const [key, value] of entries) {
      const { rows } = await query(
        `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
         RETURNING key, value`,
        [key, JSON.stringify(value)]
      );
      updated.push(rows[0]);
    }
    res.json({ settings: updated });
  })
);

module.exports = router;
