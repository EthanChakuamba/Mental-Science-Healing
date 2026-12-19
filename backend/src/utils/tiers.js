'use strict';

/** Access tier ranking and shared tier logic. */

const TIER_RANK = { free: 0, herb_buyer: 1, premium: 2 };

function rank(tier) {
  return TIER_RANK[tier] || 0;
}

/** True when `tier` is at least `minTier` (and not expired). */
function tierAtLeast(tier, expiryDate, minTier) {
  const r = rank(tier);
  if (r === 0) return rank(minTier) === 0;
  if (r < rank(minTier)) return false;
  if (!expiryDate) return true;
  return new Date(expiryDate).getTime() > Date.now();
}

/** Human-readable tier labels used by upgrade modals and emails. */
const TIER_LABELS = {
  free: 'Free Explorer',
  herb_buyer: 'Herb Buyer Access',
  premium: 'Inner Circle Mastery',
};

module.exports = { TIER_RANK, TIER_LABELS, rank, tierAtLeast };
