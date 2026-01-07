import { getAvailableChecks, type Tier } from "../tier-config";
import { checkAccessibility } from "./accessibility";
import { checkHeadingStructure } from "./heading-structure";
import { checkLlmsTxt } from "./llms-txt";
import { checkMetadataQuality } from "./metadata-quality";
import { checkReadability } from "./readability";
import { checkRobotsTxt } from "./robots-txt";
import { checkSemanticHtml } from "./semantic-html";
import { checkSitemap } from "./sitemap";
import type { CheckInput, CheckResult, CheckFunction } from "./types";

// Re-export types for convenience
export type { CheckInput, CheckResult, CheckFunction } from "./types";
export { getStatusFromScore } from "./types";

/**
 * Map of check IDs to their implementation functions
 * Add new checks here as they are implemented
 */
const CHECK_MAP: Record<string, CheckFunction> = {
  "heading-structure": checkHeadingStructure,
  "metadata-quality": checkMetadataQuality,
  "robots-txt": checkRobotsTxt,
  // Phase 4 checks (logged-in tier):
  readability: checkReadability,
  "semantic-html": checkSemanticHtml,
  accessibility: checkAccessibility,
  sitemap: checkSitemap,
  // Phase 6 checks (paid tier):
  "llms-txt": checkLlmsTxt,
};

/**
 * Get the list of check IDs that are currently implemented
 */
export function getImplementedChecks(): string[] {
  return Object.keys(CHECK_MAP);
}

/**
 * Check if a specific check is implemented
 */
export function isCheckImplemented(checkId: string): boolean {
  return checkId in CHECK_MAP;
}

/**
 * Run a single check by ID
 */
export async function runCheck(
  checkId: string,
  input: CheckInput
): Promise<CheckResult | null> {
  const checkFn = CHECK_MAP[checkId];
  if (!checkFn) {
    console.warn(`Check "${checkId}" is not implemented yet`);
    return null;
  }
  return checkFn(input);
}

/**
 * Run all available checks for a given tier
 * Only runs checks that are both:
 * 1. Available for the user's tier
 * 2. Currently implemented
 */
export async function runChecks(
  input: CheckInput,
  tier: Tier
): Promise<CheckResult[]> {
  const availableChecks = getAvailableChecks(tier);
  const implementedChecks = getImplementedChecks();

  // Filter to only run checks that are available for the tier AND implemented
  const checksToRun = availableChecks.filter((checkId) =>
    implementedChecks.includes(checkId)
  );

  // Run all checks in parallel for performance
  const results = await Promise.all(
    checksToRun.map((checkId) => runCheck(checkId, input))
  );

  // Filter out null results (unimplemented checks)
  return results.filter((r): r is CheckResult => r !== null);
}

/**
 * Get check IDs that are available for a tier but not yet implemented
 * Useful for showing "coming soon" indicators
 */
export function getUnimplementedChecksForTier(tier: Tier): string[] {
  const availableChecks = getAvailableChecks(tier);
  const implementedChecks = getImplementedChecks();

  return availableChecks.filter(
    (checkId) => !implementedChecks.includes(checkId)
  );
}
