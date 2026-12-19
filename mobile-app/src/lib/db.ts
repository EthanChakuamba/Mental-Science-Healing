import * as SQLite from 'expo-sqlite';

/**
 * Offline-first SQLite cache:
 *  - cached JSON payloads (rhythm config, herbs, audio, quotes, lessons)
 *  - pending action queue (logs created offline, flushed when online)
 *  - downloaded audio registry (offline playback)
 *  - local settings (notification prefs)
 */

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('mucusless.db');
  }
  return dbPromise;
}

export async function initDb(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pending_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,            -- 'rhythm_log' | 'water_cup' | 'vitality_log'
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS downloaded_audio (
      lesson_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      local_uri TEXT NOT NULL,
      duration_sec INTEGER NOT NULL,
      downloaded_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
}

// --- generic JSON cache -----------------------------------------------------
export async function cacheSet(key: string, payload: any): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO cache (key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
    [key, JSON.stringify(payload), Date.now()]
  );
}

export async function cacheGet<T>(key: string, maxAgeMs = 24 * 60 * 60 * 1000): Promise<T | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ payload: string; updated_at: number }>('SELECT payload, updated_at FROM cache WHERE key = ?', [key]);
  if (!row) return null;
  if (Date.now() - row.updated_at > maxAgeMs) return null;
  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return null;
  }
}

// --- pending action queue ---------------------------------------------------
export type PendingAction = { id: number; kind: string; payload: any };

export async function enqueueAction(kind: string, payload: any): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO pending_actions (kind, payload, created_at) VALUES (?, ?, ?)', [kind, JSON.stringify(payload), Date.now()]);
}

export async function takePendingActions(): Promise<PendingAction[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<PendingAction>('SELECT id, kind, payload FROM pending_actions ORDER BY id ASC LIMIT 100');
  if (rows.length) {
    await db.runAsync(`DELETE FROM pending_actions WHERE id IN (${rows.map((r) => r.id).join(',')})`);
  }
  return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) }));
}

export async function pendingActionCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM pending_actions');
  return row?.n ?? 0;
}

// --- downloaded audio -------------------------------------------------------
export async function registerDownloadedAudio(lessonId: string, title: string, localUri: string, durationSec: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO downloaded_audio (lesson_id, title, local_uri, duration_sec, downloaded_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(lesson_id) DO UPDATE SET title = excluded.title, local_uri = excluded.local_uri, downloaded_at = excluded.downloaded_at',
    [lessonId, title, localUri, durationSec, Date.now()]
  );
}

export async function getDownloadedAudio(lessonId: string): Promise<{ lesson_id: string; local_uri: string } | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ lesson_id: string; local_uri: string }>('SELECT lesson_id, local_uri FROM downloaded_audio WHERE lesson_id = ?', [lessonId]);
  return row || null;
}

export async function listDownloadedAudio(): Promise<{ lesson_id: string; title: string; local_uri: string; duration_sec: number }[]> {
  const db = await getDb();
  return db.getAllAsync('SELECT lesson_id, title, local_uri, duration_sec FROM downloaded_audio ORDER BY downloaded_at DESC');
}

export async function removeDownloadedAudio(lessonId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM downloaded_audio WHERE lesson_id = ?', [lessonId]);
}

// --- local settings (notification prefs etc.) -------------------------------
export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}
