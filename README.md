# AI-Readiness Scanner

A SaaS application that scans websites for AI-readiness, measuring how well-optimized they are for consumption by AI chatbots like ChatGPT, Claude, and Perplexity. Users input a URL and receive a score with actionable recommendations.

## Overview

Website owners need to understand how discoverable and parseable their content is for AI systems. This scanner analyzes websites against AI-readiness criteria including semantic HTML, proper metadata, llms.txt, structured data, and more.

**Based on:** [Firecrawl AI-Ready Website](https://github.com/firecrawl/ai-ready-website) scanning algorithms

## Features

- **URL Scanning**: Analyze any website for AI-readiness with Firecrawl
- **Tiered Access**: Free, logged-in, and paid tiers with progressive feature unlocking
- **9 Check Categories**: Heading structure, metadata, readability, semantic HTML, accessibility, robots.txt, sitemap, and llms.txt
- **Weighted Scoring**: Algorithm-based overall score with content and domain bonuses
- **AI Analysis**: OpenRouter-powered insights and priority recommendations (paid)
- **File Generation**: Auto-generate optimized llms.txt and Schema.org structured data (paid)
- **Scan History**: Track and compare scans over time (logged-in+)

## Tier Structure

| Tier | Auth Required | Checks | Limits |
|------|---------------|--------|--------|
| **Free** | No | 4 basic (heading, metadata, robots.txt, score) | 5 scans/month |
| **Logged-in** | Yes (free account) | 8 checks (+readability, semantic HTML, accessibility, sitemap) | 20 scans/month + history |
| **Paid** | Yes + Stripe | All 9 checks + llms.txt | 100+ scans, AI analysis, file generation |

## Tech Stack

- **Framework**: Next.js 16 with App Router, React 19, TypeScript
- **Web Scraping**: Firecrawl API (handles JS rendering)
- **AI Integration**: Vercel AI SDK + OpenRouter (100+ AI models)
- **Payments**: Stripe via Autumn SDK (simplified billing)
- **Authentication**: BetterAuth with Email/Password
- **Database**: PostgreSQL with Drizzle ORM
- **UI**: shadcn/ui components with Tailwind CSS 4

## Prerequisites

- **Node.js**: Version 18.0 or higher
- **PostgreSQL**: Local or hosted (e.g., Vercel Postgres)
- **Firecrawl Account**: For web scraping ([firecrawl.dev](https://firecrawl.dev))
- **Autumn Account**: For Stripe payments ([useautumn.com](https://useautumn.com))

## Quick Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Copy the example environment file:

```bash
cp env.example .env
```

Fill in your environment variables:

```env
# Database
POSTGRES_URL="postgresql://username:password@localhost:5432/ai_scanner"

# Authentication
BETTER_AUTH_SECRET="your-random-32-character-secret-key"

# AI via OpenRouter
OPENROUTER_API_KEY="sk-or-v1-your-key"
OPENROUTER_MODEL="openai/gpt-4o-mini"

# Firecrawl (required for scanning)
FIRECRAWL_API_KEY="fc-your-firecrawl-key"

# Autumn/Stripe (required for payments)
AUTUMN_SECRET_KEY="atm_your-autumn-key"

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Database Setup

Start PostgreSQL (using Docker):

```bash
docker compose up -d
```

Run migrations:

```bash
npm run db:migrate
```

### 4. Start Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/[...all]/       # Better Auth handler
│   │   ├── scan/                # Scan endpoints
│   │   │   ├── route.ts         # POST - start scan
│   │   │   └── [id]/
│   │   │       ├── route.ts     # GET - scan results
│   │   │       ├── ai-analysis/ # POST - generate AI insights
│   │   │       └── generate/    # POST - generate files
│   │   ├── scans/               # GET - scan history
│   │   └── autumn/[...autumn]/  # Autumn billing handler
│   ├── scan/[id]/               # Scan results page
│   ├── dashboard/scans/         # Scan history page
│   ├── pricing/                 # Pricing page
│   └── page.tsx                 # Landing page with URL input
├── components/
│   ├── scanner/                 # Scanner-specific components
│   │   ├── url-input.tsx
│   │   ├── score-gauge.tsx
│   │   ├── check-card.tsx
│   │   ├── check-list.tsx
│   │   ├── upgrade-prompt.tsx
│   │   ├── ai-insights-panel.tsx
│   │   └── file-preview.tsx
│   ├── auth/                    # Authentication components
│   └── ui/                      # shadcn/ui components
└── lib/
    ├── scanner/
    │   ├── firecrawl.ts         # Firecrawl API wrapper
    │   ├── tier-config.ts       # Tier definitions & limits
    │   ├── score-calculator.ts  # Weighted scoring
    │   ├── ai-analysis.ts       # OpenRouter analysis
    │   ├── checks/              # Individual check implementations
    │   │   ├── heading-structure.ts
    │   │   ├── metadata-quality.ts
    │   │   ├── readability.ts
    │   │   ├── semantic-html.ts
    │   │   ├── accessibility.ts
    │   │   ├── robots-txt.ts
    │   │   ├── sitemap.ts
    │   │   └── llms-txt.ts
    │   └── file-generators/     # File generation
    │       ├── llms-txt.ts
    │       └── structured-data.ts
    ├── auth.ts                  # Better Auth config
    ├── db.ts                    # Database connection
    └── schema.ts                # Drizzle schema
```

## Available Scripts

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run typecheck    # TypeScript checking
npm run db:generate  # Generate migrations
npm run db:migrate   # Run migrations
npm run db:studio    # Open Drizzle Studio
```

## Scoring Algorithm

The overall AI-readiness score is calculated using weighted checks:

```
Base Score = Sum(check_score * weight) / Sum(weights)
+ Content Bonus: +10-15 if 2+ core metrics >= 60
+ Domain Bonus: +12-20% for known tech domains
Final = min(100, base + bonuses)
```

**Check Weights:**
- Readability: 1.5x
- Heading Structure: 1.4x
- Metadata Quality: 1.2x
- Semantic HTML: 1.0x
- Accessibility: 0.9x
- Robots.txt: 0.9x
- Sitemap: 0.8x
- llms.txt: 0.3x

## Service Configuration

### Firecrawl

1. Sign up at [firecrawl.dev](https://firecrawl.dev)
2. Get your API key from the dashboard
3. Add to `.env` as `FIRECRAWL_API_KEY`

**Pricing:** Starts at $16/month based on scan volume

### Autumn (Stripe Billing)

1. Sign up at [useautumn.com](https://useautumn.com)
2. Connect your Stripe account
3. Create products in Autumn dashboard:
   - **Free**: 5 scans/month
   - **Pro**: 100 scans/month + AI features
4. Get your secret key and add to `.env` as `AUTUMN_SECRET_KEY`

### OpenRouter (AI Analysis)

1. Sign up at [openrouter.ai](https://openrouter.ai)
2. Get API key from [settings](https://openrouter.ai/settings/keys)
3. Add to `.env` as `OPENROUTER_API_KEY`

## Deployment

### Deploy to Vercel

```bash
vercel --prod
```

### Production Environment Variables

Set these in your production environment:

- `POSTGRES_URL` - Production database URL
- `BETTER_AUTH_SECRET` - 32+ character secret
- `OPENROUTER_API_KEY` - OpenRouter key
- `FIRECRAWL_API_KEY` - Firecrawl key
- `AUTUMN_SECRET_KEY` - Autumn key
- `NEXT_PUBLIC_APP_URL` - Production domain

## Claude Code Commands

This project includes custom slash commands for feature development:

| Command | Description |
|---------|-------------|
| `/create-spec` | Create feature specification with requirements and implementation plan |
| `/publish-to-github` | Publish feature to GitHub Issues and Projects |
| `/continue-feature` | Continue implementing the next task |
| `/checkpoint` | Create comprehensive checkpoint commit |

### Workflow

```bash
# Start Claude Code
claude

# Plan and discuss feature
You: I want to add competitor comparison...

# Create spec
/create-spec

# Publish to GitHub
/publish-to-github

# Implement tasks
/continue-feature
```

## Feature Specification

Full implementation details are in `specs/ai-readiness-scanner/`:

- `requirements.md` - Feature requirements and acceptance criteria
- `implementation-plan.md` - Phased tasks with technical details
- `action-required.md` - Manual setup steps

## License

MIT License - see [LICENSE](LICENSE) for details.
