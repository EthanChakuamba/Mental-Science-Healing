'use strict';

/**
 * Database initializer: applies schema.sql, then seed.sql, then replaces the
 * seed's sentinel password hashes with real scrypt hashes.
 *
 * Usage (from backend/):
 *   npm run db:init          # schema + seed + password fix (idempotent)
 *   npm run db:init:fresh    # drops all tables first, then re-inits
 */

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../config/env');
const { hashPassword } = require('../utils/password');

const DATABASE_ROOT = path.join(__dirname, '..', '..', '..', 'database');

// Sentinel used in seed.sql - replaced with real hashes below.
const SENTINEL = '!SETPASSWORD!INITDB!';

const SEEDED_PASSWORDS = {
  'admin@mucusless.app': 'Healer#2026',
  'healer@mucusless.app': 'Healer#2026',
  'demo@mucusless.app': 'Demo#2026',
  'premium@mucusless.app': 'Premium#2026',
  'gentle@mucusless.app': 'Gentle#2026',
  'paid1@mucusless.app': 'Demo#2026',
  'paid2@mucusless.app': 'Demo#2026',
};

const TABLES = [
  'payment_events', 'subscriptions', 'healer_messages', 'daily_quotes', 'written_lessons',
  'audio_lessons', 'rhythm_action_logs', 'hydration_logs', 'milestone_unlocks', 'vitality_logs',
  'qr_vouchers', 'herbs', 'user_health_flags', 'users', 'app_settings',
];

async function runSqlFile(client, filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  await client.query(sql);
  console.log(`[db:init] applied ${path.basename(filePath)} (${sql.length} chars)`);
}

async function main() {
  const fresh = process.argv.includes('--fresh');
  const client = new Client({ connectionString: env.databaseUrl });
  await client.connect();
  console.log(`[db:init] connected to ${env.databaseUrl.replace(/:[^:@/]+@/, ':****@')}`);

  if (fresh) {
    console.log('[db:init] --fresh: dropping all tables...');
    await client.query(`DROP TABLE IF EXISTS ${TABLES.join(', ')} CASCADE`);
  }

  await runSqlFile(client, path.join(DATABASE_ROOT, 'schema.sql'));
  await runSqlFile(client, path.join(DATABASE_ROOT, 'seed.sql'));

  const { rows } = await client.query('SELECT id, email FROM users WHERE password_hash = $1', [SENTINEL]);
  for (const row of rows) {
    const plain = SEEDED_PASSWORDS[row.email];
    if (!plain) {
      console.warn(`[db:init] no known password for ${row.email} - leaving sentinel (login impossible until changed)`);
      continue;
    }
    await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [row.id, hashPassword(plain)]);
    console.log(`[db:init] password set for ${row.email}`);
  }

  const { rows: counts } = await client.query(
    `SELECT (SELECT COUNT(*) FROM users)::int AS users,
            (SELECT COUNT(*) FROM herbs)::int AS herbs,
            (SELECT COUNT(*) FROM qr_vouchers)::int AS vouchers,
            (SELECT COUNT(*) FROM audio_lessons)::int AS audio,
            (SELECT COUNT(*) FROM written_lessons)::int AS lessons,
            (SELECT COUNT(*) FROM daily_quotes)::int AS quotes`
  );
  console.log('[db:init] done. Contents:', counts[0]);
  console.log('[db:init] Admin portal login: admin@mucusless.app / Healer#2026');

  await client.end();
}

main().catch((err) => {
  console.error('[db:init] FAILED:', err.message);
  process.exit(1);
});
