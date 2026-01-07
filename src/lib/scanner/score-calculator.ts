import type { CheckResult } from "./checks/types";

/**
 * Configuration for score calculation
 */
export interface ScoreConfig {
  /**
   * Threshold for core metrics to qualify for content bonus
   * Default: 60
   */
  contentBonusThreshold: number;

  /**
   * List of tech domains that receive a bonus
   */
  techDomains: string[];
}

const DEFAULT_CONFIG: ScoreConfig = {
  contentBonusThreshold: 60,
  techDomains: [
    "github.com",
    "gitlab.com",
    "stackoverflow.com",
    "dev.to",
    "medium.com",
    "hashnode.dev",
    "docs.google.com",
    "notion.so",
  ],
};

/**
 * Core check IDs that qualify for content bonus
 */
const CORE_CHECKS = ["heading-structure", "metadata-quality", "readability"];

/**
 * Calculate the overall AI-readiness score from individual check results
 *
 * Formula:
 * 1. Base Score = Weighted average of all check scores
 * 2. Content Bonus: +10-15 points if 2+ core metrics >= threshold
 * 3. Domain Bonus: +12-20% for known tech domains
 * 4. Final = min(100, base + bonuses)
 */
export function calculateOverallScore(
  results: CheckResult[],
  url?: string,
  config?: Partial<ScoreConfig>
): number {
  if (results.length === 0) {
    return 0;
  }

  const { contentBonusThreshold, techDomains } = {
    ...DEFAULT_CONFIG,
    ...config,
  };

  // Step 1: Calculate weighted average
  const totalWeight = results.reduce((sum, r) => sum + r.weight, 0);
  const weightedSum = results.reduce((sum, r) => sum + r.score * r.weight, 0);
  let baseScore = totalWeight > 0 ? weightedSum / totalWeight : 0;

  // Step 2: Content bonus (+10-15 if 2+ core metrics >= threshold)
  const passingCoreChecks = results.filter(
    (r) =>
      CORE_CHECKS.includes(r.checkId) && r.score >= contentBonusThreshold
  );

  if (passingCoreChecks.length >= 2) {
    // +10 for 2 passing, +5 for each additional
    const bonus = 10 + (passingCoreChecks.length - 2) * 5;
    baseScore += bonus;
  }

  // Step 3: Domain bonus for tech sites
  if (url) {
    try {
      const domain = new URL(url).hostname.toLowerCase();
      const isTechDomain = techDomains.some(
        (techDomain) =>
          domain === techDomain || domain.endsWith(`.${techDomain}`)
      );

      if (isTechDomain) {
        // +12% for tech domains, capped at +15 points
        const domainBonus = Math.min(baseScore * 0.12, 15);
        baseScore += domainBonus;
      }
    } catch {
      // Invalid URL, skip domain bonus
    }
  }

  // Step 4: Clamp to 0-100 and round
  return Math.min(100, Math.max(0, Math.round(baseScore)));
}

/**
 * Get a human-readable grade from a score
 */
export function getGradeFromScore(
  score: number
): {
  grade: string;
  label: string;
  color: "green" | "yellow" | "orange" | "red";
} {
  if (score >= 90) {
    return { grade: "A+", label: "Excellent", color: "green" };
  }
  if (score >= 80) {
    return { grade: "A", label: "Great", color: "green" };
  }
  if (score >= 70) {
    return { grade: "B", label: "Good", color: "green" };
  }
  if (score >= 60) {
    return { grade: "C", label: "Fair", color: "yellow" };
  }
  if (score >= 50) {
    return { grade: "D", label: "Needs Work", color: "orange" };
  }
  return { grade: "F", label: "Poor", color: "red" };
}

/**
 * Get a summary of which areas need improvement
 */
export function getImprovementSummary(results: CheckResult[]): {
  critical: CheckResult[];
  warnings: CheckResult[];
  passing: CheckResult[];
} {
  return {
    critical: results.filter((r) => r.status === "fail"),
    warnings: results.filter((r) => r.status === "warning"),
    passing: results.filter((r) => r.status === "pass"),
  };
}

/**
 * Get the top N recommendations sorted by impact (based on weight and score delta)
 */
export function getTopRecommendations(
  results: CheckResult[],
  limit: number = 5
): string[] {
  // Sort by impact: low score * high weight = high priority
  const sortedResults = [...results].sort((a, b) => {
    const impactA = (100 - a.score) * a.weight;
    const impactB = (100 - b.score) * b.weight;
    return impactB - impactA;
  });

  // Collect recommendations from highest impact checks
  const recommendations: string[] = [];
  for (const result of sortedResults) {
    for (const rec of result.recommendations) {
      if (!recommendations.includes(rec)) {
        recommendations.push(rec);
        if (recommendations.length >= limit) {
          return recommendations;
        }
      }
    }
  }

  return recommendations;
}
