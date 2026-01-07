---
name: scanner-check
description: |
  Create new AI-readiness scanner checks following the established pattern. Use when:
  (1) Adding a new check to the scanner (e.g., heading-structure, readability, semantic-html)
  (2) Implementing checks from the implementation plan in src/lib/scanner/checks/
  (3) User asks to "create a check", "add a scanner check", or "implement the X check"
  Each check analyzes a specific aspect of website AI-readiness and returns a score with recommendations.
---

# Scanner Check Skill

Create scanner checks that analyze websites for AI-readiness.

## Check Interface

Every check must implement this interface:

```typescript
interface CheckResult {
  checkId: string;        // kebab-case identifier (e.g., "heading-structure")
  score: number;          // 0-100
  weight: number;         // Multiplied by 10 (e.g., 14 = 1.4x weight)
  status: "pass" | "warning" | "fail";
  details: Record<string, unknown>;  // Check-specific data
  recommendations: string[];          // Actionable improvements
}

interface CheckInput {
  url: string;
  html: string;
  markdown: string;
  metadata: {
    title?: string;
    description?: string;
    author?: string;
  };
}

type CheckFunction = (input: CheckInput) => Promise<CheckResult>;
```

## Standard Weights

| Check | Weight | Value |
|-------|--------|-------|
| readability | 1.5x | 15 |
| heading-structure | 1.4x | 14 |
| metadata-quality | 1.2x | 12 |
| semantic-html | 1.0x | 10 |
| accessibility | 0.9x | 9 |
| robots-txt | 0.9x | 9 |
| sitemap | 0.8x | 8 |
| llms-txt | 0.3x | 3 |

## Creating a New Check

### 1. Create check file

Location: `src/lib/scanner/checks/{check-id}.ts`

```typescript
import { JSDOM } from "jsdom";
import type { CheckInput, CheckResult } from "./types";

export async function check{PascalName}(input: CheckInput): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  let score = 100;
  const recommendations: string[] = [];
  const details: Record<string, unknown> = {};

  // === ANALYSIS LOGIC ===
  // Deduct points for issues found
  // Add recommendations for each issue
  // Populate details with metrics

  // === DETERMINE STATUS ===
  const status = score >= 70 ? "pass" : score >= 40 ? "warning" : "fail";

  return {
    checkId: "{check-id}",
    score: Math.max(0, Math.min(100, score)),
    weight: {weight},
    status,
    details,
    recommendations,
  };
}
```

### 2. Register in orchestrator

Add to `src/lib/scanner/checks/index.ts`:

```typescript
import { check{PascalName} } from "./{check-id}";

const CHECK_MAP: Record<string, CheckFunction> = {
  // ... existing checks
  "{check-id}": check{PascalName},
};
```

### 3. Add to tier config

Update `src/lib/scanner/tier-config.ts` if the check should be tier-restricted.

## Scoring Guidelines

- Start at 100, deduct for issues found
- Major issues: -20 to -40 points
- Minor issues: -5 to -15 points
- Always clamp final score to 0-100
- Status thresholds: pass ≥70, warning ≥40, fail <40

## Recommendation Guidelines

- Be specific and actionable
- Start with a verb (Add, Remove, Update, Ensure)
- Include the "why" when not obvious
- Limit to 3-5 recommendations max

## Example: Heading Structure Check

```typescript
import { JSDOM } from "jsdom";
import type { CheckInput, CheckResult } from "./types";

export async function checkHeadingStructure(input: CheckInput): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  let score = 100;
  const recommendations: string[] = [];

  const h1s = doc.querySelectorAll("h1");
  const allHeadings = doc.querySelectorAll("h1, h2, h3, h4, h5, h6");

  // Check H1 count
  if (h1s.length === 0) {
    score -= 40;
    recommendations.push("Add a single H1 heading to define the page topic for AI systems");
  } else if (h1s.length > 1) {
    score -= 20;
    recommendations.push(`Found ${h1s.length} H1 headings - use only one H1 per page`);
  }

  // Check hierarchy
  const levels = Array.from(allHeadings).map(h => parseInt(h.tagName[1]));
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] - levels[i - 1] > 1) {
      score -= 10;
      recommendations.push("Avoid skipping heading levels (e.g., H1 to H3)");
      break;
    }
  }

  return {
    checkId: "heading-structure",
    score: Math.max(0, score),
    weight: 14,
    status: score >= 70 ? "pass" : score >= 40 ? "warning" : "fail",
    details: { h1Count: h1s.length, totalHeadings: allHeadings.length },
    recommendations,
  };
}
```

## Check-Specific Patterns

### DOM-based checks (heading, semantic, accessibility)

```typescript
const dom = new JSDOM(input.html);
const doc = dom.window.document;
// Use querySelectorAll, getAttribute, textContent, etc.
```

### Text-based checks (readability)

```typescript
const text = input.markdown.replace(/[#*`\[\]()]/g, ""); // Strip markdown
// Analyze sentences, words, syllables
```

### External file checks (robots.txt, sitemap, llms.txt)

```typescript
const robotsUrl = new URL("/robots.txt", input.url).href;
const response = await fetch(robotsUrl);
// Parse and analyze file content
```

## Required Dependencies

All checks need the types file. Create `src/lib/scanner/checks/types.ts` first.

DOM checks need:
```bash
npm add jsdom && npm add -D @types/jsdom
```

## Detailed Specifications

See [references/check-specifications.md](references/check-specifications.md) for:
- Exact scoring criteria for each check
- Details object structure
- Recommendation templates
- Algorithm implementations (readability, syllable counting)
