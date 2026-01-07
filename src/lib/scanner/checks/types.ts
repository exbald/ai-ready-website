/**
 * Result from a single check
 */
export interface CheckResult {
  checkId: string;
  score: number; // 0-100
  weight: number; // e.g., 14 = 1.4x weight multiplier (stored as integer)
  status: "pass" | "warning" | "fail";
  details: Record<string, unknown>;
  recommendations: string[];
}

/**
 * Input provided to each check function
 */
export interface CheckInput {
  url: string;
  html: string;
  markdown: string;
  metadata: {
    title?: string;
    description?: string;
    ogImage?: string;
    language?: string;
  };
}

/**
 * Type for check functions
 */
export type CheckFunction = (input: CheckInput) => Promise<CheckResult>;

/**
 * Helper to determine status from score
 */
export function getStatusFromScore(score: number): "pass" | "warning" | "fail" {
  if (score >= 70) return "pass";
  if (score >= 40) return "warning";
  return "fail";
}
