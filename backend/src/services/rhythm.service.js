'use strict';

const { query } = require('../config/db');
const { getFlags, generalAdvisories } = require('./safety.service');

const WINDOW_META = {
  morning: {
    key: 'morning',
    label: 'Morning Alignment & Water Fast',
    hours: 'Wake-up - 12:00 PM',
    essence: 'Water first. Herbal tea. Stillness before noise.',
  },
  midday: {
    key: 'midday',
    label: 'Midday Fruit & Juice Window',
    hours: '12:00 PM - 4:00 PM',
    essence: 'Break the fast gently with ripe, water-rich fruit.',
  },
  evening: {
    key: 'evening',
    label: 'Evening Salad & Herb Window',
    hours: '4:00 PM - 7:00 PM',
    essence: 'Starchless greens, chewed well, finished before 7:00 PM.',
  },
  overnight: {
    key: 'overnight',
    label: 'Overnight Cellular Renewal',
    hours: '7:00 PM - Wake-up',
    essence: 'The deepest cleansing happens while you rest.',
  },
};

const FRUIT_GUIDE = [
  'Ripe banana - easiest transition fruit for a heavy digestion',
  'Pawpaw (papaya) - gentle on the stomach, rich in natural enzymes',
  'Mango - sweet and filling when fully ripe',
  'Orange or naartjie - juiced or whole, best before 4 PM',
  'Watermelon - excellent hydration on hot afternoons',
  'Grapes (dark) - clean quick energy for the afternoon dip',
  'Sweet apple or pear - a calm close to the fruit window',
  'Dates (a few) - only if energy genuinely runs low',
];

function currentWindowKey(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 16) return 'midday';
  if (hour >= 16 && hour < 19) return 'evening';
  return 'overnight';
}

async function getSetting(key, fallback) {
  const { rows } = await query('SELECT value FROM app_settings WHERE key = $1', [key]);
  if (!rows.length) return fallback;
  return rows[0].value;
}

/**
 * Rhythm configuration: the four windows plus recommended herbs pulled live
 * from the dispensary so admin edits propagate immediately.
 */
async function getRhythmConfig() {
  const { rows } = await query(
    `SELECT id, lookup_code, common_name, botanical_name, category, contraindication_tags
       FROM herbs
      WHERE is_active = TRUE AND category IN ('morning_tea', 'evening_herb', 'salad_green')
      ORDER BY lookup_code ASC`
  );
  const byCategory = (cat) => rows.filter((h) => h.category === cat);
  const goalCups = await getSetting('hydration_goal_cups', 8);
  const eveningCutoff = await getSetting('evening_cutoff', '19:00');
  const reminderTime = await getSetting('evening_reminder_time', '18:30');

  return {
    windows: Object.values(WINDOW_META),
    recommended: {
      morningTeas: byCategory('morning_tea'),
      eveningHerbs: byCategory('evening_herb'),
      saladGreens: byCategory('salad_green'),
    },
    fruitGuide: FRUIT_GUIDE,
    hydrationGoalCups: Number(goalCups) || 8,
    eveningCutoff,
    eveningReminderTime: reminderTime,
  };
}

/** Everything the Home dashboard needs for the current day. */
async function getToday(userId) {
  const [flags, config, quoteRows, hydrationRows, actionRows] = await Promise.all([
    getFlags(userId),
    getRhythmConfig(),
    query(
      `SELECT quote_text, author_or_theme FROM daily_quotes
        WHERE display_date = CURRENT_DATE
       UNION ALL
       SELECT quote_text, author_or_theme FROM (
         SELECT quote_text, author_or_theme,
                ROW_NUMBER() OVER (ORDER BY id) AS rn
           FROM daily_quotes WHERE display_date IS NULL
       ) pool
        WHERE rn = (MOD(EXTRACT(DOY FROM CURRENT_DATE)::int - 1, GREATEST((
          SELECT COUNT(*) FROM daily_quotes WHERE display_date IS NULL), 1)) + 1)
       LIMIT 1`
    ),
    query(
      `SELECT cups FROM hydration_logs WHERE user_id = $1 AND date = CURRENT_DATE`,
      [userId]
    ),
    query(
      `SELECT action FROM rhythm_action_logs WHERE user_id = $1 AND local_date = CURRENT_DATE`,
      [userId]
    ),
  ]);

  const actions = {};
  for (const row of actionRows.rows) actions[row.action] = true;

  const gentle = flags.is_pregnant || flags.is_breastfeeding || flags.has_bp_issue || flags.has_diabetes ||
    flags.has_kidney_liver_issue || flags.on_medication || flags.eating_disorder_history;

  return {
    date: new Date().toISOString().slice(0, 10),
    currentWindow: currentWindowKey(),
    windows: config.windows,
    recommended: config.recommended,
    fruitGuide: config.fruitGuide,
    hydration: { cups: hydrationRows.rows[0]?.cups || 0, goal: config.hydrationGoalCups },
    actions,
    quote: quoteRows.rows[0] || null,
    isGentleMode: gentle,
    advisories: generalAdvisories(flags),
  };
}

/** One rhythm action per day (idempotent); water cups are counted separately. */
async function logAction(userId, action) {
  const { rowCount } = await query(
    `INSERT INTO rhythm_action_logs (user_id, action, local_date)
     VALUES ($1, $2, CURRENT_DATE)
     ON CONFLICT (user_id, local_date, action) DO NOTHING`,
    [userId, action]
  );
  return { alreadyLogged: rowCount === 0 };
}

async function addWaterCup(userId) {
  const { rows } = await query(
    `INSERT INTO hydration_logs (user_id, date, cups)
     VALUES ($1, CURRENT_DATE, 1)
     ON CONFLICT (user_id, date) DO UPDATE
        SET cups = LEAST(hydration_logs.cups + 1, 40), updated_at = now()
     RETURNING cups`,
    [userId]
  );
  return { cups: rows[0].cups };
}

module.exports = { WINDOW_META, FRUIT_GUIDE, currentWindowKey, getRhythmConfig, getToday, logAction, addWaterCup, getSetting };
