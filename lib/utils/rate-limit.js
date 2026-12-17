// In-memory sliding window rate limiter for login abuse & sensitive mutations.
// Keyed by identifier (e.g., "login:email", "join:userId", "ip:1.2.3.4").

const globalStore = global.__cricketManiaRateLimits || new Map();
global.__cricketManiaRateLimits = globalStore;

/**
 * Checks and increments rate limit bucket.
 * @param {string} key Unique limiter bucket key
 * @param {number} maxRequests Max allowed requests inside windowMs
 * @param {number} windowMs Time window in milliseconds
 * @returns {{ allowed: boolean, remaining: number, retryAfterSec: number }}
 */
export function checkRateLimit(key, maxRequests = 10, windowMs = 60_000) {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (globalStore.get(key) || []).filter((ts) => ts > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    globalStore.set(key, timestamps);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  timestamps.push(now);
  globalStore.set(key, timestamps);

  // Opportunistic cleanup when map gets large
  if (globalStore.size > 5000) {
    for (const [k, arr] of globalStore.entries()) {
      const kept = arr.filter((ts) => ts > now - 3_600_000);
      if (kept.length === 0) globalStore.delete(k);
      else globalStore.set(k, kept);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSec: 0,
  };
}
