'use strict';

/**
 * Tiny fixed-window in-memory rate limiter (per IP + route bucket).
 * Good enough for auth abuse protection on a single-node deployment.
 * For horizontal scaling, swap for a Redis-backed limiter.
 */

const buckets = new Map();

function rateLimit({ windowMs = 15 * 60 * 1000, max = 30, name = 'global' } = {}) {
  // periodic cleanup so the map cannot grow unbounded
  if (!buckets.get('__janitor__')) {
    buckets.set('__janitor__', true);
    setInterval(() => {
      const cutoff = Date.now() - 30 * 60 * 1000;
      for (const [key, entry] of buckets.entries()) {
        if (key !== '__janitor__' && entry.resetAt < cutoff) buckets.delete(key);
      }
    }, 10 * 60 * 1000).unref();
  }

  return (req, res, next) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
      .toString()
      .split(',')[0]
      .trim();
    const key = `${name}:${ip}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      const secs = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(secs));
      return res.status(429).json({
        error: { code: 'RATE_LIMITED', message: `Too many requests. Please try again in ${secs} seconds.` },
      });
    }
    next();
  };
}

module.exports = { rateLimit };
