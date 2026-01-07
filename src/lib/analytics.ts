/**
 * Analytics tracking utilities.
 *
 * This module provides a simple analytics tracking interface that can be
 * extended to integrate with third-party providers (Vercel Analytics,
 * PostHog, Mixpanel, etc.)
 */

export type AnalyticsEvent =
  | "scan_started"
  | "scan_completed"
  | "scan_failed"
  | "scan_cached"
  | "ai_analysis_requested"
  | "ai_analysis_completed"
  | "file_generated"
  | "upgrade_prompt_shown"
  | "checkout_started"
  | "checkout_completed";

export interface AnalyticsProperties {
  // Scan events
  url?: string | undefined;
  tier?: string | undefined;
  score?: number | undefined;
  duration?: number | undefined;
  cached?: boolean | undefined;
  error?: string | undefined;

  // AI events
  scanId?: string | undefined;

  // File events
  fileType?: string | undefined;

  // Checkout events
  productId?: string | undefined;
  price?: number | undefined;

  // General
  userId?: string | undefined;
  location?: string | undefined;
  path?: string | undefined;
  [key: string]: unknown;
}

/**
 * Check if analytics is enabled.
 * Currently always returns true, but can be configured via environment.
 */
export function isAnalyticsEnabled(): boolean {
  return process.env.NODE_ENV === "production" || process.env.ENABLE_ANALYTICS === "true";
}

/**
 * Track an analytics event.
 * In production, this would send to your analytics provider.
 */
export function track(_event: AnalyticsEvent, _properties?: AnalyticsProperties): void {
  if (!isAnalyticsEnabled()) {
    return;
  }

  // Track event
  // TODO: Integrate with your preferred analytics provider
  // Examples:
  // - Vercel Analytics: import { track } from '@vercel/analytics'
  //   track(_event, _properties);
  // - PostHog: posthog.capture(_event, _properties)
  // - Mixpanel: mixpanel.track(_event, _properties)
}

/**
 * Track a page view.
 */
export function trackPageView(path: string, properties?: AnalyticsProperties): void {
  track("scan_started" as AnalyticsEvent, { ...properties, path });
}

/**
 * Track scan events with helper functions.
 */
export const scanAnalytics = {
  started: (url: string, tier: string, userId?: string) =>
    track("scan_started", { url, tier, userId }),

  completed: (url: string, tier: string, score: number, duration: number, userId?: string) =>
    track("scan_completed", { url, tier, score, duration, userId }),

  failed: (url: string, tier: string, error: string, userId?: string) =>
    track("scan_failed", { url, tier, error, userId }),

  cached: (url: string, tier: string, scanId: string, userId?: string) =>
    track("scan_cached", { url, tier, scanId, cached: true, userId }),
};

/**
 * Track AI analysis events.
 */
export const aiAnalytics = {
  requested: (scanId: string, userId: string) =>
    track("ai_analysis_requested", { scanId, userId }),

  completed: (scanId: string, userId: string, duration: number) =>
    track("ai_analysis_completed", { scanId, userId, duration }),
};

/**
 * Track file generation events.
 */
export const fileAnalytics = {
  generated: (scanId: string, fileType: string, userId: string) =>
    track("file_generated", { scanId, fileType, userId }),
};

/**
 * Track upgrade/checkout events.
 */
export const checkoutAnalytics = {
  upgradePromptShown: (location: string, tier: string, userId?: string) =>
    track("upgrade_prompt_shown", { location, tier, userId }),

  started: (productId: string, userId: string) =>
    track("checkout_started", { productId, userId }),

  completed: (productId: string, userId: string, price: number) =>
    track("checkout_completed", { productId, userId, price }),
};
