/**
 * Simple in-memory rate limiter
 * For production with multiple instances, consider Redis
 */

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

// WARNING: In-memory rate limiter is lost on serverless cold starts.
// For production at scale, consider using Redis/Vercel KV for persistent rate limiting
// across function instances. Current implementation provides protection within a
// single warm function instance only.
const rateLimitStore = new Map<string, RateLimitRecord>();

// Cleanup old entries every 10 minutes
setInterval(
  () => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      if (record.resetAt < now) {
        rateLimitStore.delete(key);
      }
    }
  },
  10 * 60 * 1000,
);

export interface RateLimitConfig {
  /** Maximum requests per window */
  limit: number;
  /** Window duration in milliseconds */
  window: number;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

/**
 * Check rate limit for a given identifier (usually IP address)
 *
 * @param identifier - Unique identifier (IP address, user ID, etc.)
 * @param config - Rate limit configuration
 * @returns Rate limit result
 */
export function checkRateLimit(identifier: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const record = rateLimitStore.get(identifier);

  // No record or expired window - allow and create new record
  if (!record || record.resetAt < now) {
    const resetAt = now + config.window;
    rateLimitStore.set(identifier, { count: 1, resetAt });

    return {
      success: true,
      limit: config.limit,
      remaining: config.limit - 1,
      reset: resetAt,
    };
  }

  // Within window - check if limit exceeded
  if (record.count >= config.limit) {
    return {
      success: false,
      limit: config.limit,
      remaining: 0,
      reset: record.resetAt,
    };
  }

  // Increment count
  record.count++;
  rateLimitStore.set(identifier, record);

  return {
    success: true,
    limit: config.limit,
    remaining: config.limit - record.count,
    reset: record.resetAt,
  };
}

/**
 * Get the client IP address from a request, using trusted headers only.
 *
 * Order matches `proxy.ts`: `x-vercel-forwarded-for` (set by Vercel's edge,
 * first entry if it is a list), then `x-real-ip`, else `"unknown"`.
 *
 * `cf-connecting-ip` and `x-forwarded-for` are deliberately ignored. With
 * DNS-only (no Cloudflare proxy) requests reach Vercel directly, so a client
 * can send either header and pick its own rate-limit bucket.
 *
 * @param request - Incoming request
 * @returns The client IP, or `"unknown"` when no trusted header is present
 * @example
 * ```ts
 * const req = new Request("https://ollie.gg", {
 *   headers: { "x-vercel-forwarded-for": "203.0.113.7, 10.0.0.1" },
 * });
 * getClientIP(req); // "203.0.113.7"
 * ```
 */
export function getClientIP(request: Request): string {
  const { headers } = request;
  return (
    headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/**
 * Clear rate limit store (for testing only)
 * @internal
 */
export function clearRateLimitStore(): void {
  rateLimitStore.clear();
}
