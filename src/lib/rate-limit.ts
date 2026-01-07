import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Rate limiting utilities using Upstash Redis.
 * Falls back to no-op if Redis is not configured.
 */

let redis: Redis | null = null;
const ratelimiters: Map<string, Ratelimit> = new Map();

/**
 * Check if rate limiting is configured.
 */
export function isRateLimitConfigured(): boolean {
  return !!(
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

/**
 * Get or create the Redis client.
 */
function getRedis(): Redis | null {
  if (!isRateLimitConfigured()) {
    return null;
  }

  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }

  return redis;
}

/**
 * Get or create a rate limiter with the specified configuration.
 */
function getRateLimiter(
  name: string,
  limiter: ReturnType<typeof Ratelimit.slidingWindow>
): Ratelimit | null {
  const redisClient = getRedis();
  if (!redisClient) {
    return null;
  }

  if (!ratelimiters.has(name)) {
    ratelimiters.set(
      name,
      new Ratelimit({
        redis: redisClient,
        limiter,
        analytics: true,
        prefix: `ratelimit:${name}`,
      })
    );
  }

  return ratelimiters.get(name)!;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

/**
 * Rate limit for scan API requests.
 * - Anonymous users: 5 requests per minute
 * - Authenticated users: 20 requests per minute
 */
export async function rateLimitScan(
  identifier: string,
  isAuthenticated: boolean
): Promise<RateLimitResult> {
  const limiter = getRateLimiter(
    isAuthenticated ? "scan:auth" : "scan:anon",
    isAuthenticated
      ? Ratelimit.slidingWindow(20, "1 m") // 20 per minute for authenticated
      : Ratelimit.slidingWindow(5, "1 m") // 5 per minute for anonymous
  );

  if (!limiter) {
    // If rate limiting is not configured, allow all requests
    return {
      success: true,
      limit: 0,
      remaining: 0,
      reset: 0,
    };
  }

  const result = await limiter.limit(identifier);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  };
}

/**
 * Rate limit for AI analysis API requests.
 * - 10 requests per minute per user
 */
export async function rateLimitAiAnalysis(
  identifier: string
): Promise<RateLimitResult> {
  const limiter = getRateLimiter(
    "ai-analysis",
    Ratelimit.slidingWindow(10, "1 m")
  );

  if (!limiter) {
    return {
      success: true,
      limit: 0,
      remaining: 0,
      reset: 0,
    };
  }

  const result = await limiter.limit(identifier);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  };
}

/**
 * Rate limit for file generation API requests.
 * - 10 requests per minute per user
 */
export async function rateLimitGenerate(
  identifier: string
): Promise<RateLimitResult> {
  const limiter = getRateLimiter("generate", Ratelimit.slidingWindow(10, "1 m"));

  if (!limiter) {
    return {
      success: true,
      limit: 0,
      remaining: 0,
      reset: 0,
    };
  }

  const result = await limiter.limit(identifier);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  };
}

/**
 * General purpose rate limiter.
 * @param name - Unique name for this rate limiter
 * @param identifier - The identifier to rate limit (e.g., IP, user ID)
 * @param limit - Number of requests allowed
 * @param window - Time window (e.g., "1 m", "1 h", "1 d")
 */
export async function rateLimit(
  name: string,
  identifier: string,
  limit: number,
  window: `${number} ${"s" | "m" | "h" | "d"}`
): Promise<RateLimitResult> {
  const limiter = getRateLimiter(name, Ratelimit.slidingWindow(limit, window));

  if (!limiter) {
    return {
      success: true,
      limit: 0,
      remaining: 0,
      reset: 0,
    };
  }

  const result = await limiter.limit(identifier);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  };
}
