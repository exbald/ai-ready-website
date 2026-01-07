import { eq, and, gte, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { scan, scanResult } from "@/lib/schema";
import type { Tier } from "./tier-config";

/**
 * Cache configuration for repeat URL scans
 */
export const CACHE_CONFIG = {
  // Free tier: cache for 1 hour
  free: 60 * 60 * 1000,
  // Logged-in tier: cache for 30 minutes
  logged_in: 30 * 60 * 1000,
  // Paid tier: cache for 15 minutes (fresher results)
  paid: 15 * 60 * 1000,
} as const;

export interface CachedScan {
  id: string;
  url: string;
  normalizedUrl: string;
  tier: Tier;
  status: "pending" | "processing" | "completed" | "failed";
  overallScore: number | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  completedAt: Date | null;
}

export interface CachedScanResult {
  checkId: string;
  score: number;
  weight: number;
  status: string;
  details: Record<string, unknown> | null;
  recommendations: string[] | null;
}

/**
 * Check if a cached scan exists for the given URL and tier
 * Returns the cached scan if found and still valid, null otherwise
 */
export async function getCachedScan(
  normalizedUrl: string,
  tier: Tier
): Promise<{
  scan: CachedScan;
  results: CachedScanResult[];
} | null> {
  const cacheWindow = CACHE_CONFIG[tier];
  const cutoffDate = new Date(Date.now() - cacheWindow);

  // Find a completed scan for this URL within the cache window
  const cachedScans = await db
    .select()
    .from(scan)
    .where(
      and(
        eq(scan.normalizedUrl, normalizedUrl),
        eq(scan.status, "completed"),
        gte(scan.completedAt, cutoffDate)
      )
    )
    .orderBy(desc(scan.completedAt))
    .limit(1);

  const cachedScan = cachedScans[0];
  if (!cachedScan) {
    return null;
  }

  // Get the results for this scan
  const results = await db
    .select()
    .from(scanResult)
    .where(eq(scanResult.scanId, cachedScan.id));

  return {
    scan: {
      id: cachedScan.id,
      url: cachedScan.url,
      normalizedUrl: cachedScan.normalizedUrl,
      tier: cachedScan.tier as Tier,
      status: cachedScan.status as "completed",
      overallScore: cachedScan.overallScore,
      metadata: cachedScan.metadata as Record<string, unknown> | null,
      createdAt: cachedScan.createdAt,
      completedAt: cachedScan.completedAt,
    },
    results: results.map((r) => ({
      checkId: r.checkId,
      score: r.score,
      weight: r.weight,
      status: r.status,
      details: r.details as Record<string, unknown> | null,
      recommendations: r.recommendations as string[] | null,
    })),
  };
}

/**
 * Get the cache TTL for a given tier in seconds
 */
export function getCacheTtl(tier: Tier): number {
  return Math.floor(CACHE_CONFIG[tier] / 1000);
}

/**
 * Format cache information for API response
 */
export function formatCacheInfo(
  cachedAt: Date,
  tier: Tier
): {
  cached: boolean;
  cachedAt: string;
  expiresIn: number;
} {
  const ttl = CACHE_CONFIG[tier];
  const expiresAt = new Date(cachedAt.getTime() + ttl);
  const expiresIn = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));

  return {
    cached: true,
    cachedAt: cachedAt.toISOString(),
    expiresIn,
  };
}
