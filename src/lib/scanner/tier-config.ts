export const TIERS = {
  free: {
    checks: ["heading-structure", "metadata-quality", "robots-txt"],
    scansPerMonth: 5,
    hasAiAnalysis: false,
    hasFileGeneration: false,
  },
  logged_in: {
    checks: [
      "heading-structure",
      "metadata-quality",
      "robots-txt",
      "readability",
      "semantic-html",
      "accessibility",
      "sitemap",
    ],
    scansPerMonth: 20,
    hasAiAnalysis: false,
    hasFileGeneration: false,
  },
  paid: {
    checks: [
      "heading-structure",
      "metadata-quality",
      "robots-txt",
      "readability",
      "semantic-html",
      "accessibility",
      "sitemap",
      "llms-txt",
    ],
    scansPerMonth: 100,
    hasAiAnalysis: true,
    hasFileGeneration: true,
  },
} as const;

export type Tier = keyof typeof TIERS;

export function getAvailableChecks(tier: Tier): readonly string[] {
  return TIERS[tier].checks;
}

export function getTierLimits(tier: Tier) {
  return {
    scansPerMonth: TIERS[tier].scansPerMonth,
    hasAiAnalysis: TIERS[tier].hasAiAnalysis,
    hasFileGeneration: TIERS[tier].hasFileGeneration,
  };
}

/**
 * All possible checks across all tiers
 */
export const ALL_CHECKS = [
  "heading-structure",
  "metadata-quality",
  "robots-txt",
  "readability",
  "semantic-html",
  "accessibility",
  "sitemap",
  "llms-txt",
] as const;

export type CheckId = (typeof ALL_CHECKS)[number];

/**
 * Check metadata for display purposes
 */
export const CHECK_METADATA: Record<
  CheckId,
  { name: string; description: string; weight: number }
> = {
  "heading-structure": {
    name: "Heading Structure",
    description: "Analyzes H1-H6 hierarchy for clear content organization",
    weight: 14, // 1.4x
  },
  "metadata-quality": {
    name: "Metadata Quality",
    description: "Checks title, description, and Open Graph tags",
    weight: 15, // 1.5x
  },
  "robots-txt": {
    name: "Robots.txt",
    description: "Validates robots.txt file and AI crawler permissions",
    weight: 12, // 1.2x
  },
  readability: {
    name: "Readability",
    description: "Analyzes text readability using Flesch-Kincaid score",
    weight: 15, // 1.5x
  },
  "semantic-html": {
    name: "Semantic HTML",
    description: "Checks for proper use of semantic HTML5 elements",
    weight: 12, // 1.2x
  },
  accessibility: {
    name: "Accessibility",
    description: "Basic accessibility checks for images, links, and forms",
    weight: 13, // 1.3x
  },
  sitemap: {
    name: "Sitemap",
    description: "Validates sitemap.xml presence and structure",
    weight: 10, // 1.0x
  },
  "llms-txt": {
    name: "LLMs.txt",
    description: "Checks for llms.txt file for AI assistant guidance",
    weight: 12, // 1.2x
  },
};

/**
 * Determines the tier based on session state (sync version)
 * Use getTierWithAutumn for accurate tier detection with Autumn
 */
export function getTierFromSession(session: {
  user?: { id: string };
} | null): Tier {
  if (!session?.user) {
    return "free";
  }
  // Note: This sync version returns logged_in as default
  // Use getTierWithAutumn for accurate paid tier detection
  return "logged_in";
}

/**
 * Determines the tier by checking Autumn subscription status
 * This is the async version that accurately detects paid tier
 */
export async function getTierWithAutumn(session: {
  user?: { id: string };
} | null): Promise<Tier> {
  if (!session?.user) {
    return "free";
  }

  // Import autumn lazily to avoid circular dependencies
  const { autumn } = await import("@/lib/autumn");

  // If Autumn is not configured, fall back to logged_in tier
  if (!autumn.isConfigured()) {
    return "logged_in";
  }

  // Check if user has access to paid features via Autumn
  const isPaid = await autumn.isPaidCustomer(session.user.id);

  return isPaid ? "paid" : "logged_in";
}
