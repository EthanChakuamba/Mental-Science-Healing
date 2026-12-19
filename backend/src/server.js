'use strict';

const express = require('express');
const env = require('./config/env');
const { checkConnection } = require('./config/db');
const { requireMediaToken } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1);

// ---------------------------------------------------------------------------
// Security headers (minimal helmet equivalent, no extra dependency)
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// CORS for the admin portal and web PWA
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && env.webOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'false');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

// Stripe webhook needs the RAW body for signature verification - mount first.
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json', limit: '1mb' }));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));

// Lightweight request log (morgan equivalent)
if (!env.isProd) {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`);
    });
    next();
  });
}

// ---------------------------------------------------------------------------
// Protected media: audio files require a signed media token; covers are public.
// ---------------------------------------------------------------------------
app.use(
  '/media',
  (req, res, next) => {
    if (req.path.startsWith('/audio/')) return requireMediaToken(req, res, next);
    next();
  },
  express.static(env.uploadDir, { maxAge: '7d', fallthrough: true })
);

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'mucusless-healing-api', time: new Date().toISOString() });
});

app.get('/api/health/db', async (req, res) => {
  try {
    await checkConnection();
    res.json({ ok: true, database: 'connected' });
  } catch (err) {
    res.status(503).json({ ok: false, database: 'unreachable', message: err.message });
  }
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/onboarding', require('./routes/onboarding.routes'));
app.use('/api/rhythm', require('./routes/rhythm.routes'));
app.use('/api/vitality', require('./routes/vitality.routes'));
app.use('/api/herbs', require('./routes/herbs.routes'));
app.use('/api/scan', require('./routes/scan.routes'));
app.use('/api/vouchers', require('./routes/vouchers.routes'));
app.use('/api/audio', require('./routes/audio.routes'));
app.use('/api/quotes', require('./routes/quotes.routes'));
app.use('/api/lessons', require('./routes/lessons.routes'));
app.use('/api/healer', require('./routes/healer.routes'));
app.use('/api/subscriptions', require('./routes/subscriptions.routes'));
app.use('/api/webhooks', require('./routes/webhooks.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/admin', require('./routes/admin-content.routes'));

app.use(notFoundHandler);
app.use(errorHandler);

let server;

if (require.main === module) {
  checkConnection()
    .then(() => {
      console.log('[db] connected');
    })
    .catch((err) => {
      console.warn('[db] WARNING: database not reachable on startup -', err.message);
      console.warn('[db] The API will start, but endpoints will fail until PostgreSQL is reachable.');
      console.warn('[db] Run `npm run db:init` and check DATABASE_URL.');
    })
    .finally(() => {
      server = app.listen(env.port, () => {
        console.log(`Mucusless Healing API listening on http://localhost:${env.port} (${env.nodeEnv})`);
      });
    });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      console.log(`\n${signal} received - shutting down.`);
      if (server) server.close(() => process.exit(0));
      else process.exit(0);
    });
  }
}

module.exports = app;
