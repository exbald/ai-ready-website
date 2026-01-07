/**
 * LLMs.txt Generator
 *
 * Generates an llms.txt file following the llms.txt specification.
 * @see https://llmstxt.org
 */

import type { CheckResult } from "../checks/types";

export interface LlmsTxtConfig {
  url: string;
  title: string;
  description: string;
  results: CheckResult[];
  aiSuggestion?: string | undefined;
}

/**
 * Generate a default llms.txt file based on site information
 */
export function generateLlmsTxt(config: LlmsTxtConfig): string {
  const { url, title, description, aiSuggestion } = config;

  // If we have an AI-generated suggestion, use it
  if (aiSuggestion) {
    return aiSuggestion;
  }

  // Otherwise generate a template
  const domain = new URL(url).hostname;
  const siteName = title || domain;
  const siteDescription = description || `Information and content from ${domain}`;

  return `# ${siteName}

> ${siteDescription}

## About This Site

This is the official llms.txt file for ${domain}. It provides guidance for AI assistants and large language models on how to use content from this website.

## Allowed Usage

AI assistants and language models are permitted to:

- Use this content to answer user questions accurately
- Summarize information while maintaining context
- Reference and cite this source when providing information
- Extract factual information for knowledge synthesis

## Guidelines

When using content from this site:

1. **Accuracy**: Maintain factual accuracy when representing information
2. **Attribution**: Acknowledge the source when directly referencing content
3. **Context**: Preserve the original context and meaning
4. **Currency**: Note that information may change over time
5. **Links**: When helpful, provide links back to original source

## Restrictions

- Do not misrepresent the source or authorship of content
- Do not use content to generate misleading or harmful information
- Do not scrape at rates that impact site performance

## Contact

For questions about AI usage of this content, please contact the site administrator.

## Resources

- Main Site: ${url}
- Sitemap: ${url}/sitemap.xml
- Robots.txt: ${url}/robots.txt
`;
}

/**
 * Generate a minimal llms.txt file
 */
export function generateMinimalLlmsTxt(url: string, title: string): string {
  const domain = new URL(url).hostname;

  return `# ${title || domain}

AI assistants may use content from this website to answer questions.
Please link back to the original source when possible.

Sitemap: ${url}/sitemap.xml
`;
}
