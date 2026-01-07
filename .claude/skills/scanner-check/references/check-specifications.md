# Check Specifications Reference

Detailed specifications for each scanner check based on Firecrawl's ai-ready-website algorithms.

## Table of Contents

1. [Heading Structure](#heading-structure)
2. [Metadata Quality](#metadata-quality)
3. [Robots.txt](#robotstxt)
4. [Readability](#readability)
5. [Semantic HTML](#semantic-html)
6. [Accessibility](#accessibility)
7. [Sitemap](#sitemap)
8. [llms.txt](#llmstxt)

---

## Heading Structure

**Check ID:** `heading-structure`
**Weight:** 14 (1.4x)
**Tier:** Free

### What to Check

| Criterion | Points | Condition |
|-----------|--------|-----------|
| H1 exists | -40 | No H1 found |
| Single H1 | -20 | Multiple H1s |
| Hierarchy | -10 | Skipped levels (H1→H3) |
| Descriptive | -15 | H1 too short (<10 chars) or generic |

### Details to Capture

```typescript
{
  h1Count: number,
  h1Text: string | null,
  totalHeadings: number,
  hierarchyValid: boolean,
  headingLevels: number[]
}
```

### Recommendations

- "Add a single H1 heading to define the main topic"
- "Use only one H1 per page - found {n} H1 headings"
- "Avoid skipping heading levels for better document structure"
- "Make H1 more descriptive - currently too short or generic"

---

## Metadata Quality

**Check ID:** `metadata-quality`
**Weight:** 12 (1.2x)
**Tier:** Free

### What to Check

| Criterion | Points | Condition |
|-----------|--------|-----------|
| Title exists | -30 | Missing `<title>` |
| Title length | -10 | <30 or >60 chars |
| Description exists | -25 | Missing meta description |
| Description length | -10 | <50 or >160 chars |
| Author | -5 | Missing meta author |
| Canonical | -10 | Missing canonical URL |
| Open Graph | -10 | Missing og:title/description |

### Details to Capture

```typescript
{
  title: string | null,
  titleLength: number,
  description: string | null,
  descriptionLength: number,
  author: string | null,
  canonical: string | null,
  hasOpenGraph: boolean
}
```

### Recommendations

- "Add a descriptive title tag (30-60 characters recommended)"
- "Add a meta description summarizing the page content"
- "Include an author meta tag for attribution"
- "Add Open Graph tags for better social sharing and AI discovery"

---

## Robots.txt

**Check ID:** `robots-txt`
**Weight:** 9 (0.9x)
**Tier:** Free

### What to Check

| Criterion | Points | Condition |
|-----------|--------|-----------|
| File exists | -40 | 404 or error fetching |
| Has user-agent | -20 | No User-agent directive |
| Sitemap reference | -15 | No Sitemap directive |
| AI bot rules | -10 | Blocks GPTBot, ClaudeBot, etc. |
| Valid syntax | -15 | Parse errors |

### Details to Capture

```typescript
{
  exists: boolean,
  hasUserAgent: boolean,
  hasSitemap: boolean,
  sitemapUrls: string[],
  blockedBots: string[],
  allowedBots: string[]
}
```

### AI Bot User Agents

Check for rules affecting:
- `GPTBot` (OpenAI)
- `ClaudeBot` / `Claude-Web` (Anthropic)
- `PerplexityBot`
- `Googlebot` (indirect AI impact)
- `Bingbot` (indirect AI impact)

### Recommendations

- "Create a robots.txt file at the domain root"
- "Add User-agent directives to control crawler access"
- "Include Sitemap directive pointing to your XML sitemap"
- "Consider allowing AI crawlers (GPTBot, ClaudeBot) for better AI discoverability"

---

## Readability

**Check ID:** `readability`
**Weight:** 15 (1.5x)
**Tier:** Logged-in

### What to Check

Uses Flesch-Kincaid Reading Ease formula:

```
Score = 206.835 - (1.015 × ASL) - (84.6 × ASW)

ASL = Average Sentence Length (words/sentences)
ASW = Average Syllables per Word
```

| Flesch Score | Grade Level | AI Readability |
|--------------|-------------|----------------|
| 90-100 | 5th grade | Excellent |
| 80-89 | 6th grade | Good |
| 70-79 | 7th grade | Good |
| 60-69 | 8-9th grade | Acceptable |
| 50-59 | 10-12th grade | Warning |
| 30-49 | College | Warning |
| 0-29 | Graduate | Fail |

### Details to Capture

```typescript
{
  fleschScore: number,
  avgWordsPerSentence: number,
  avgSyllablesPerWord: number,
  totalWords: number,
  totalSentences: number,
  gradeLevel: string
}
```

### Syllable Counting Algorithm

```typescript
function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}
```

### Recommendations

- "Simplify sentence structure - average {n} words per sentence is too high"
- "Use shorter, more common words to improve readability"
- "Break up long paragraphs into smaller, digestible chunks"
- "Aim for 8th-grade reading level for optimal AI comprehension"

---

## Semantic HTML

**Check ID:** `semantic-html`
**Weight:** 10 (1.0x)
**Tier:** Logged-in

### What to Check

| Element | Points | Condition |
|---------|--------|-----------|
| `<main>` | -15 | Missing |
| `<article>` | -10 | Missing on content pages |
| `<nav>` | -10 | Missing |
| `<header>` | -10 | Missing |
| `<footer>` | -5 | Missing |
| `<section>` | -5 | Not used for content grouping |
| `<aside>` | 0 | Optional |

### Details to Capture

```typescript
{
  hasMain: boolean,
  hasArticle: boolean,
  hasNav: boolean,
  hasHeader: boolean,
  hasFooter: boolean,
  sectionCount: number,
  asideCount: number,
  divOveruse: boolean  // >50 divs without semantic elements
}
```

### Recommendations

- "Wrap main content in a `<main>` element"
- "Use `<article>` for self-contained content blocks"
- "Add `<nav>` around navigation menus"
- "Replace generic `<div>` elements with semantic alternatives where appropriate"

---

## Accessibility

**Check ID:** `accessibility`
**Weight:** 9 (0.9x)
**Tier:** Logged-in

### What to Check

| Criterion | Points | Condition |
|-----------|--------|-----------|
| Images without alt | -5 each | Max -25 |
| Missing lang attribute | -15 | `<html>` without lang |
| Missing form labels | -5 each | Max -20 |
| Missing ARIA landmarks | -10 | No role attributes |
| Skip link | -5 | No skip navigation link |
| Color contrast | -10 | Inline styles with poor contrast |

### Details to Capture

```typescript
{
  imagesWithoutAlt: number,
  totalImages: number,
  hasLangAttribute: boolean,
  langValue: string | null,
  formsWithoutLabels: number,
  hasAriaLandmarks: boolean,
  hasSkipLink: boolean
}
```

### Recommendations

- "Add alt text to {n} images missing descriptions"
- "Add lang attribute to `<html>` element (e.g., lang='en')"
- "Associate form inputs with labels using for/id attributes"
- "Add ARIA landmarks (role='main', role='navigation', etc.)"

---

## Sitemap

**Check ID:** `sitemap`
**Weight:** 8 (0.8x)
**Tier:** Logged-in

### What to Check

| Criterion | Points | Condition |
|-----------|--------|-----------|
| Sitemap exists | -40 | 404 at /sitemap.xml |
| Valid XML | -20 | Parse errors |
| Has URLs | -20 | Empty sitemap |
| Has lastmod | -10 | Missing lastmod dates |
| Has priority | -5 | Missing priority |
| Reasonable size | -5 | >50,000 URLs (sitemap index needed) |

### Details to Capture

```typescript
{
  exists: boolean,
  isValid: boolean,
  urlCount: number,
  hasLastmod: boolean,
  hasPriority: boolean,
  hasChangefreq: boolean,
  isSitemapIndex: boolean
}
```

### Recommendations

- "Create an XML sitemap at /sitemap.xml"
- "Fix XML syntax errors in sitemap"
- "Add `<lastmod>` dates to help crawlers prioritize fresh content"
- "Use a sitemap index for sites with >50,000 URLs"

---

## llms.txt

**Check ID:** `llms-txt`
**Weight:** 3 (0.3x)
**Tier:** Paid

### What to Check

| Criterion | Points | Condition |
|-----------|--------|-----------|
| File exists | -50 | 404 at /llms.txt |
| Has content | -20 | Empty file |
| Has description | -15 | No site description |
| Has usage info | -10 | No AI usage permissions |
| Valid format | -5 | Markdown formatting issues |

### Details to Capture

```typescript
{
  exists: boolean,
  hasContent: boolean,
  hasDescription: boolean,
  hasUsagePermissions: boolean,
  hasSitemap: boolean,
  hasContactInfo: boolean,
  wordCount: number
}
```

### Expected llms.txt Format

```markdown
# Site Name

> Brief description of what the site provides

## About
Extended description of site purpose and content.

## Allowed Usage
- How AI may use this content
- Attribution requirements
- Restrictions if any

## Contact
Contact information for AI usage questions

## Sitemap
Link to sitemap for content discovery
```

### Recommendations

- "Create an llms.txt file to explicitly communicate with AI systems"
- "Add a clear description of your site's purpose and content"
- "Specify how AI systems may use your content"
- "Include contact information for AI-related inquiries"
