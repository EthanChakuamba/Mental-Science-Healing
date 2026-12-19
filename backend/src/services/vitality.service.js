'use strict';

const { query, withTransaction } = require('../config/db');
const { computeVitality, computeBmi, MILESTONES, BMI_SAFETY_FLOOR } = require('../utils/vitality');

async function getUserContext(userId) {
  const { rows } = await query(
    'SELECT height_cm, current_weight_kg, starting_weight_kg, is_gentle_mode FROM users WHERE id = $1',
    [userId]
  );
  return rows[0] || null;
}

/** Insert-or-update today's (or a given date's) vitality log and evaluate milestones. */
async function upsertLog(userId, { date = null, weightKg = null, bloating = null, fog = null, mucus = null }) {
  return withTransaction(async (client) => {
    const { rows: userRows } = await client.query(
      'SELECT height_cm FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    const user = userRows[0];
    if (!user) return null;
    if (!user.height_cm) {
      const err = new Error('Height is not set. Complete your safety triage first.');
      err.statusCode = 400;
      err.code = 'HEIGHT_MISSING';
      throw err;
    }

    const logDate = date || new Date().toISOString().slice(0, 10);
    const { rows: existing } = await client.query(
      'SELECT * FROM vitality_logs WHERE user_id = $1 AND date = $2',
      [userId, logDate]
    );
    const prev = existing[0] || {};

    const weight = weightKg !== null && weightKg !== undefined ? Number(weightKg) : prev.weight_kg || null;
    const bloatScore = bloating !== null && bloating !== undefined ? bloating : prev.bloating_score;
    const fogScore = fog !== null && fog !== undefined ? fog : prev.fog_score;
    const mucusScore = mucus !== null && mucus !== undefined ? mucus : prev.mucus_score;

    const bmi = weight !== null ? computeBmi(weight, user.height_cm) : prev.bmi || null;
    const computed = computeVitality({
      bmiOverride: bmi,
      bloating: bloatScore || 0,
      fog: fogScore || 0,
      mucus: mucusScore || 0,
    });

    const hasAnyInput = weight !== null || bloatScore !== null || fogScore !== null || mucusScore !== null;
    if (!hasAnyInput) {
      const err = new Error('Nothing to log: provide a weight or at least one evening score.');
      err.statusCode = 400;
      err.code = 'EMPTY_LOG';
      throw err;
    }

    const { rows: saved } = await client.query(
      `INSERT INTO vitality_logs
         (user_id, date, weight_kg, bmi, bloating_score, fog_score, mucus_score,
          bmi_obstruction, daily_obstruction, calculated_vitality)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (user_id, date) DO UPDATE SET
         weight_kg = EXCLUDED.weight_kg,
         bmi = EXCLUDED.bmi,
         bloating_score = EXCLUDED.bloating_score,
         fog_score = EXCLUDED.fog_score,
         mucus_score = EXCLUDED.mucus_score,
         bmi_obstruction = EXCLUDED.bmi_obstruction,
         daily_obstruction = EXCLUDED.daily_obstruction,
         calculated_vitality = EXCLUDED.calculated_vitality,
         updated_at = now()
       RETURNING *`,
      [
        userId, logDate, weight, bmi, bloatScore, fogScore, mucusScore,
        computed.bmiObstruction, computed.dailyObstruction, computed.vitality,
      ]
    );

    if (weight !== null) {
      await client.query(
        `UPDATE users SET current_weight_kg = $2,
                          starting_weight_kg = COALESCE(starting_weight_kg, $2),
                          updated_at = now()
          WHERE id = $1`,
        [userId, weight]
      );
    }

    // Milestone evaluation against the best score ever achieved.
    const { rows: bestRows } = await client.query(
      'SELECT MAX(calculated_vitality) AS best FROM vitality_logs WHERE user_id = $1',
      [userId]
    );
    const best = Number(bestRows[0]?.best || 0);
    const newlyUnlocked = [];
    for (const milestone of MILESTONES) {
      if (best >= milestone.threshold) {
        const { rows } = await client.query(
          `INSERT INTO milestone_unlocks (user_id, milestone_key, vitality_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id, milestone_key) DO NOTHING
           RETURNING milestone_key`,
          [userId, milestone.key, best]
        );
        if (rows.length) newlyUnlocked.push(milestone.key);
      }
    }

    const safetyFloorTriggered = bmi !== null && bmi <= BMI_SAFETY_FLOOR;
    return {
      log: saved[0],
      computed: { ...computed, bmi },
      newlyUnlocked,
      safetyFloorTriggered,
    };
  });
}

/** Dashboard summary: today's score, obstructions, streak, milestones, 7-day sparkline. */
async function getSummary(userId) {
  const user = await getUserContext(userId);
  const { rows: logs } = await query(
    `SELECT * FROM vitality_logs WHERE user_id = $1 ORDER BY date DESC LIMIT 30`,
    [userId]
  );
  const latest = logs[0] || null;

  // Consecutive-day streak ending at the most recent log (logs are date DESC).
  let streak = 0;
  if (logs.length) {
    const dayMs = 24 * 60 * 60 * 1000;
    const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
    let expected = dayKey(logs[0].date);
    for (const log of logs) {
      if (dayKey(log.date) === expected) {
        streak += 1;
        expected = new Date(new Date(expected + 'T00:00:00Z').getTime() - dayMs).toISOString().slice(0, 10);
      } else if (dayKey(log.date) > expected) {
        continue; // duplicate/edge guard, keep walking back
      } else {
        break; // first gap ends the streak
      }
    }
  }

  const { rows: unlockedRows } = await query(
    'SELECT milestone_key, unlocked_at FROM milestone_unlocks WHERE user_id = $1',
    [userId]
  );
  const unlockedMap = new Map(unlockedRows.map((r) => [r.milestone_key, r.unlocked_at]));
  const milestones = MILESTONES.map((m) => ({
    ...m,
    unlocked: unlockedMap.has(m.key),
    unlockedAt: unlockedMap.get(m.key) || null,
  }));

  const bmi = latest?.bmi ? Number(latest.bmi) : (user?.height_cm && user?.current_weight_kg
    ? computeBmi(user.current_weight_kg, user.height_cm) : null);
  const mode = bmi !== null && bmi <= BMI_SAFETY_FLOOR ? 'maintenance' : 'cleansing';

  return {
    hasHeight: Boolean(user?.height_cm),
    hasLogs: logs.length > 0,
    latest: latest
      ? {
          date: latest.date,
          weightKg: latest.weight_kg !== null ? Number(latest.weight_kg) : null,
          bmi: latest.bmi !== null ? Number(latest.bmi) : null,
          bloatingScore: latest.bloating_score,
          fogScore: latest.fog_score,
          mucusScore: latest.mucus_score,
          bmiObstruction: latest.bmi_obstruction !== null ? Number(latest.bmi_obstruction) : null,
          dailyObstruction: latest.daily_obstruction,
          vitality: latest.calculated_vitality !== null ? Number(latest.calculated_vitality) : null,
        }
      : null,
    streak,
    mode,
    isGentleMode: Boolean(user?.is_gentle_mode),
    milestones,
    history7: logs.slice(0, 7).reverse().map((l) => ({
      date: l.date,
      vitality: l.calculated_vitality !== null ? Number(l.calculated_vitality) : null,
      obstruction: (Number(l.bmi_obstruction || 0) + (l.daily_obstruction || 0)),
    })),
  };
}

async function getHistory(userId, days = 30) {
  const capped = Math.max(7, Math.min(365, days));
  const { rows } = await query(
    `SELECT date, weight_kg, bmi, bloating_score, fog_score, mucus_score,
            bmi_obstruction, daily_obstruction, calculated_vitality
       FROM vitality_logs WHERE user_id = $1
        AND date >= CURRENT_DATE - ($2::int - 1)
      ORDER BY date ASC`,
    [userId, capped]
  );
  return rows.map((l) => ({
    date: l.date,
    weightKg: l.weight_kg !== null ? Number(l.weight_kg) : null,
    bmi: l.bmi !== null ? Number(l.bmi) : null,
    bloatingScore: l.bloating_score,
    fogScore: l.fog_score,
    mucusScore: l.mucus_score,
    bmiObstruction: l.bmi_obstruction !== null ? Number(l.bmi_obstruction) : null,
    dailyObstruction: l.daily_obstruction,
    vitality: l.calculated_vitality !== null ? Number(l.calculated_vitality) : null,
  }));
}

/** Simple correlation insight (premium analytics): how evening scores trend vs weight. */
async function getInsights(userId) {
  const history = await getHistory(userId, 90);
  if (history.length < 5) {
    return { available: false, message: 'Log at least 5 days to unlock symptom correlation insights.' };
  }
  const n = history.length;
  const xs = history.map((h, i) => i);
  const ys = history.map((h) => h.dailyObstruction ?? 0);
  const slope = linearSlope(xs, ys);
  const avgStart = ys.slice(0, Math.min(7, n)).reduce((a, b) => a + b, 0) / Math.min(7, n);
  const avgEnd = ys.slice(-Math.min(7, n)).reduce((a, b) => a + b, 0) / Math.min(7, n);
  const dominant = ['digestive heaviness', 'morning sluggishness', 'tongue coating / mucus'][
    ['bloatingScore', 'fogScore', 'mucusScore'].map((k) => history.reduce((a, h) => a + (h[k] || 0), 0))
      .indexOf(Math.max(...['bloatingScore', 'fogScore', 'mucusScore'].map((k) => history.reduce((a, h) => a + (h[k] || 0), 0))))
  ];
  return {
    available: true,
    obstructionTrend: avgEnd < avgStart ? 'falling' : avgEnd > avgStart ? 'rising' : 'flat',
    avgDailyObstructionStart7: Math.round(avgStart * 10) / 10,
    avgDailyObstructionLast7: Math.round(avgEnd * 10) / 10,
    dominantSymptom: dominant,
    slopePerDay: Math.round(slope * 1000) / 1000,
    note:
      avgEnd < avgStart
        ? `Your functional obstruction is falling: from ~${avgStart.toFixed(1)} in your first week to ~${avgEnd.toFixed(1)} now. Keep the rhythm steady.`
        : avgEnd > avgStart
          ? `Functional obstruction is rising slightly (week 1: ~${avgStart.toFixed(1)}, last 7 days: ~${avgEnd.toFixed(1)}). Check evening portions and the 7:00 PM cutoff first.`
          : 'Your evening scores are steady. Trends need more days to reveal themselves.',
  };
}

function linearSlope(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

module.exports = { upsertLog, getSummary, getHistory, getInsights };
