'use strict';

/**
 * Minimal .env loader (dotenv equivalent, no dependency).
 * Parses KEY=VALUE lines from backend/.env when present. Existing
 * environment variables always win, so real env vars override the file.
 */

const fs = require('fs');
const path = require('path');

function loadEnvFile(explicitPath) {
  const envPath = explicitPath || path.join(__dirname, '..', '..', '.env');
  let content;
  try {
    content = fs.readFileSync(envPath, 'utf8');
  } catch {
    return false; // no .env file - fine, everything can come from the environment
  }
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
  return true;
}

module.exports = { loadEnvFile };
