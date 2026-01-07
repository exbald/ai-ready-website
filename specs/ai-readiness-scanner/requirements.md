# Requirements: AI-Readiness Scanner SaaS

## Overview

Build a SaaS application that scans websites for AI-readiness, measuring how well-optimized they are for consumption by AI chatbots like ChatGPT, Claude, and Perplexity. Users input a URL and receive a score with actionable recommendations.

## Problem Statement

Website owners need to understand how discoverable and parseable their content is for AI systems. Currently, there's no easy way to assess whether a website follows best practices for AI consumption (semantic HTML, proper metadata, llms.txt, structured data, etc.).

## Solution

A tiered scanning service that:
- Analyzes websites against AI-readiness criteria
- Provides scores and actionable recommendations
- Generates optimization files (llms.txt, structured data) for paid users

## Source References

- **Scanning Logic**: Based on https://github.com/firecrawl/ai-ready-website
- **Base Infrastructure**: Current boilerplate (auth, DB, UI components)

## Tier Structure

| Tier | Auth Required | Checks Available | Features |
|------|---------------|------------------|----------|
| **Free** | No | 4 basic (heading, metadata, robots.txt, overall score) | 5 scans/month |
| **Logged-in** | Yes (free account) | 8 checks (+readability, semantic HTML, accessibility, sitemap) | 20 scans/month, scan history |
| **Paid** | Yes + Stripe | All 9 checks + llms.txt | AI analysis, recommendations, file generation, 100+ scans/month |

## Functional Requirements

### FR-1: URL Scanning
- Users can input any valid URL to scan
- System validates URL format before scanning
- Scans are processed via Firecrawl API (handles JS rendering)
- Results are stored in database for history

### FR-2: Check Categories

#### Basic Checks (Free Tier)
1. **Heading Structure** (1.4x weight) - H1 uniqueness, hierarchy validation
2. **Metadata Quality** (1.2x weight) - Title, description, author tags
3. **Robots.txt** (0.9x weight) - User-agent rules, sitemap references
4. **Overall Score** - Weighted aggregate of all checks

#### Extended Checks (Logged-in Tier)
5. **Readability** (1.5x weight) - Flesch-Kincaid scoring
6. **Semantic HTML** (1.0x weight) - HTML5 elements, ARIA usage
7. **Accessibility** (0.9x weight) - Alt text, ARIA labels
8. **Sitemap** (0.8x weight) - XML validation, structure

#### Premium Checks (Paid Tier)
9. **llms.txt** (0.3x weight) - AI usage permissions file

### FR-3: Scoring Algorithm
```
Base Score = Sum(check_score * weight) / Sum(weights)
+ Content Bonus: +10-15 if 2+ core metrics >= 60
+ Domain Bonus: +12-20% for known tech domains
Final = min(100, base + bonuses)
```

### FR-4: Tier-Based Access Control
- Free users see locked indicators for checks they can't access
- Upgrade prompts appear inline for locked features
- Usage limits enforced via Autumn SDK

### FR-5: AI Analysis (Paid Only)
- OpenRouter-powered analysis of scan results
- Content quality assessment for AI consumption
- Information architecture evaluation
- Top 5 priority recommendations

### FR-6: File Generation (Paid Only)
- Generate optimized llms.txt file based on scan results
- Generate Schema.org JSON-LD structured data recommendations
- Preview and download generated files

### FR-7: Scan History (Logged-in+)
- Authenticated users can view past scans
- Scans linked to user account
- Filterable/sortable history

### FR-8: Payments via Autumn
- Stripe integration through Autumn SDK
- Usage tracking (scans per month)
- Checkout flow for upgrades
- No manual webhook handling required

## Non-Functional Requirements

### NFR-1: Performance
- Scan initiation response < 500ms
- Full scan completion < 30 seconds (typical)
- Results page loads < 2 seconds

### NFR-2: Reliability
- Handle Firecrawl API errors gracefully
- Retry logic for transient failures
- Clear error messaging for users

### NFR-3: Security
- URL validation to prevent SSRF
- Rate limiting on scan endpoints
- Session-based authentication

### NFR-4: Scalability
- Database indexes on frequently queried fields
- Stateless API design
- Caching for repeat scans of same URL

## Acceptance Criteria

### AC-1: Free Tier Flow
- [ ] User can scan URL without authentication
- [ ] 4 basic checks display with scores
- [ ] Overall score shown prominently
- [ ] Locked checks visible with upgrade prompts
- [ ] 5 scan/month limit enforced

### AC-2: Logged-in Tier Flow
- [ ] User registers/logs in
- [ ] 8 checks now visible and functional
- [ ] Scan history accessible in dashboard
- [ ] 20 scan/month limit enforced
- [ ] Upgrade prompts for AI features

### AC-3: Paid Tier Flow
- [ ] User completes Stripe checkout via Autumn
- [ ] All 9 checks available
- [ ] AI analysis button works
- [ ] File generation produces valid llms.txt
- [ ] 100+ scans available

### AC-4: Results Display
- [ ] Circular score gauge shows overall score
- [ ] Individual check cards show score + details
- [ ] Recommendations are actionable
- [ ] Locked features clearly marked

### AC-5: Payments
- [ ] Pricing page displays all tiers
- [ ] Checkout redirects to Stripe
- [ ] Subscription state reflects immediately
- [ ] Usage counts accurately

## Out of Scope (Future)

- Submission service (submitting to AI training data, directories)
- Competitor comparison
- White-label/API access
- Team accounts
- Scheduled recurring scans

## Dependencies

- Firecrawl API ($16+/month) - Web scraping with JS rendering
- Autumn/Stripe - Payment processing
- OpenRouter (existing) - AI analysis
- PostgreSQL (existing) - Data storage
