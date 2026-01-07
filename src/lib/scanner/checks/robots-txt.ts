import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

// Common AI crawler user agents
const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "Claude-Web",
  "ClaudeBot",
  "Anthropic-AI",
  "CCBot",
  "PerplexityBot",
  "Googlebot",
  "Bingbot",
  "Google-Extended",
] as const;

interface RobotsTxtDetails {
  exists: boolean;
  hasUserAgentRules: boolean;
  hasSitemap: boolean;
  sitemapUrls: string[];
  blockedAiCrawlers: string[];
  allowedAiCrawlers: string[];
  hasDisallowAll: boolean;
  rawContent?: string;
  issues: string[];
  fetchError?: string;
}

/**
 * Parses robots.txt content and extracts rules
 */
function parseRobotsTxt(content: string): {
  userAgentRules: Map<string, { allow: string[]; disallow: string[] }>;
  sitemaps: string[];
} {
  const userAgentRules = new Map<
    string,
    { allow: string[]; disallow: string[] }
  >();
  const sitemaps: string[] = [];

  let currentUserAgent = "*";
  const lines = content.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip empty lines and comments
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const colonIndex = trimmed.indexOf(":");
    if (colonIndex === -1) continue;

    const directive = trimmed.slice(0, colonIndex).trim().toLowerCase();
    const value = trimmed.slice(colonIndex + 1).trim();

    if (directive === "user-agent") {
      currentUserAgent = value;
      if (!userAgentRules.has(currentUserAgent)) {
        userAgentRules.set(currentUserAgent, { allow: [], disallow: [] });
      }
    } else if (directive === "disallow") {
      const rules = userAgentRules.get(currentUserAgent);
      if (rules) {
        rules.disallow.push(value);
      }
    } else if (directive === "allow") {
      const rules = userAgentRules.get(currentUserAgent);
      if (rules) {
        rules.allow.push(value);
      }
    } else if (directive === "sitemap") {
      sitemaps.push(value);
    }
  }

  return { userAgentRules, sitemaps };
}

/**
 * Checks if an AI crawler is blocked based on robots.txt rules
 */
function isCrawlerBlocked(
  crawler: string,
  userAgentRules: Map<string, { allow: string[]; disallow: string[] }>
): boolean {
  // Check specific rules for this crawler
  const crawlerRules = userAgentRules.get(crawler);
  if (crawlerRules) {
    // If there's a disallow all with no allow, it's blocked
    if (
      crawlerRules.disallow.includes("/") &&
      crawlerRules.allow.length === 0
    ) {
      return true;
    }
  }

  // Check wildcard rules
  const wildcardRules = userAgentRules.get("*");
  if (wildcardRules) {
    if (
      wildcardRules.disallow.includes("/") &&
      wildcardRules.allow.length === 0
    ) {
      // Blocked by wildcard, but check if this specific crawler has allow rules
      if (!crawlerRules) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Checks robots.txt for AI-readiness
 *
 * Validates:
 * - robots.txt file exists
 * - Contains proper user-agent rules
 * - References sitemap
 * - AI crawlers are not blocked (or intentionally allowed)
 */
export async function checkRobotsTxt(
  input: CheckInput
): Promise<CheckResult> {
  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Build robots.txt URL
  let robotsUrl: string;
  try {
    const url = new URL(input.url);
    robotsUrl = `${url.protocol}//${url.host}/robots.txt`;
  } catch {
    return {
      checkId: "robots-txt",
      score: 0,
      weight: CHECK_METADATA["robots-txt"].weight,
      status: "fail",
      details: {
        exists: false,
        hasUserAgentRules: false,
        hasSitemap: false,
        sitemapUrls: [],
        blockedAiCrawlers: [],
        allowedAiCrawlers: [],
        hasDisallowAll: false,
        issues: ["Invalid URL provided"],
        fetchError: "Invalid URL",
      } satisfies RobotsTxtDetails,
      recommendations: ["Provide a valid URL to check robots.txt"],
    };
  }

  // Fetch robots.txt
  let robotsContent: string | null = null;
  let fetchError: string | undefined;

  try {
    const response = await fetch(robotsUrl, {
      headers: {
        "User-Agent": "AI-Readiness-Scanner/1.0",
      },
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      robotsContent = await response.text();
    } else if (response.status === 404) {
      robotsContent = null;
    } else {
      fetchError = `HTTP ${response.status}`;
    }
  } catch (error) {
    fetchError =
      error instanceof Error ? error.message : "Failed to fetch robots.txt";
  }

  // No robots.txt found
  if (robotsContent === null && !fetchError) {
    score -= 30;
    recommendations.push(
      "Create a robots.txt file to guide AI and search engine crawlers"
    );
    issues.push("robots.txt not found");

    return {
      checkId: "robots-txt",
      score,
      weight: CHECK_METADATA["robots-txt"].weight,
      status: getStatusFromScore(score),
      details: {
        exists: false,
        hasUserAgentRules: false,
        hasSitemap: false,
        sitemapUrls: [],
        blockedAiCrawlers: [],
        allowedAiCrawlers: [],
        hasDisallowAll: false,
        issues,
      } satisfies RobotsTxtDetails,
      recommendations,
    };
  }

  // Fetch error
  if (fetchError) {
    score -= 15;
    issues.push(`Error fetching robots.txt: ${fetchError}`);

    return {
      checkId: "robots-txt",
      score,
      weight: CHECK_METADATA["robots-txt"].weight,
      status: getStatusFromScore(score),
      details: {
        exists: false,
        hasUserAgentRules: false,
        hasSitemap: false,
        sitemapUrls: [],
        blockedAiCrawlers: [],
        allowedAiCrawlers: [],
        hasDisallowAll: false,
        issues,
        fetchError,
      } satisfies RobotsTxtDetails,
      recommendations: ["Ensure robots.txt is accessible"],
    };
  }

  // Parse robots.txt
  const { userAgentRules, sitemaps } = parseRobotsTxt(robotsContent!);

  const hasUserAgentRules = userAgentRules.size > 0;
  const hasSitemap = sitemaps.length > 0;

  // Check for sitemap reference
  if (!hasSitemap) {
    score -= 15;
    recommendations.push("Add a Sitemap directive to your robots.txt file");
    issues.push("No sitemap reference in robots.txt");
  }

  // Check AI crawler permissions
  const blockedAiCrawlers: string[] = [];
  const allowedAiCrawlers: string[] = [];

  for (const crawler of AI_CRAWLERS) {
    if (isCrawlerBlocked(crawler, userAgentRules)) {
      blockedAiCrawlers.push(crawler);
    } else {
      allowedAiCrawlers.push(crawler);
    }
  }

  // Check for disallow all
  const wildcardRules = userAgentRules.get("*");
  const hasDisallowAll = Boolean(
    wildcardRules?.disallow.includes("/") && wildcardRules.allow.length === 0
  );

  if (hasDisallowAll) {
    score -= 25;
    recommendations.push(
      "Your robots.txt blocks all crawlers. Consider allowing AI crawlers for better discoverability"
    );
    issues.push("Disallow all in robots.txt");
  } else if (blockedAiCrawlers.length > 0) {
    // Blocking some AI crawlers is a conscious choice, slight penalty
    score -= blockedAiCrawlers.length * 3;
    if (blockedAiCrawlers.length > 3) {
      recommendations.push(
        `Consider allowing more AI crawlers. Currently blocking: ${blockedAiCrawlers.join(", ")}`
      );
    }
    issues.push(`Blocking ${blockedAiCrawlers.length} AI crawler(s)`);
  }

  // Empty robots.txt is valid but not optimal
  if (!hasUserAgentRules) {
    score -= 10;
    recommendations.push(
      "Add user-agent rules to your robots.txt to guide crawlers"
    );
    issues.push("No user-agent rules defined");
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: RobotsTxtDetails = {
    exists: true,
    hasUserAgentRules,
    hasSitemap,
    sitemapUrls: sitemaps,
    blockedAiCrawlers,
    allowedAiCrawlers,
    hasDisallowAll,
    rawContent: robotsContent!.slice(0, 2000), // Limit stored content
    issues,
  };

  return {
    checkId: "robots-txt",
    score,
    weight: CHECK_METADATA["robots-txt"].weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
