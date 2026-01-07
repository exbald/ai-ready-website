# Action Required: AI-Readiness Scanner SaaS

Manual steps that must be completed by a human. These cannot be automated.

---

## Before Implementation

- [x] **Create Firecrawl account** - Required for web scraping with JS rendering. Sign up at https://firecrawl.dev/ and get API key
- [x] **Get Firecrawl API key** - Copy API key from Firecrawl dashboard for `FIRECRAWL_API_KEY` env var
- [x] **Create Autumn account** - Required for Stripe billing integration. Sign up at https://useautumn.com/
- [x] **Connect Stripe to Autumn** - Link your Stripe account in Autumn dashboard for payment processing
- [x] **Get Autumn secret key** - Copy secret key from Autumn settings for `AUTUMN_SECRET_KEY` env var

---

## During Implementation (Phase 5)

- [ ] **Configure Autumn products** - Create products in Autumn dashboard:
  - **Free tier**: `{ features: [{ id: "scans", included: 5, interval: "month" }] }`
  - **Pro tier**: `{ features: [{ id: "scans", included: 100, interval: "month" }], price: $19/month }`
- [ ] **Set Stripe prices** - Configure actual pricing in Stripe via Autumn dashboard
- [ ] **Configure Autumn feature: ai-analysis** - Add boolean feature for AI analysis access (Pro tier only)
- [ ] **Configure Autumn feature: file-generation** - Add boolean feature for file generation (Pro tier only)

---

## After Implementation

- [ ] **Set production environment variables** - Add to production environment:
  ```
  FIRECRAWL_API_KEY=fc-...
  AUTUMN_SECRET_KEY=atm_...
  ```
- [ ] **Test Stripe checkout flow** - Verify payments work in Stripe test mode before going live
- [ ] **Switch Stripe to live mode** - When ready, switch from test to live keys in Autumn/Stripe

---

## Optional Enhancements

- [ ] **Set up Upstash Redis** - For rate limiting (optional but recommended for production)
- [ ] **Configure analytics** - Add analytics tracking (PostHog, Plausible, etc.)

---

> **Note:** These tasks are also listed in context within `implementation-plan.md`

## Cost Considerations

| Service | Estimated Cost | Notes |
|---------|---------------|-------|
| Firecrawl | $16+/month | Based on scan volume |
| Autumn | Free tier available | Percentage on Stripe transactions |
| OpenRouter | Pay-per-use | Already configured in project |
| Stripe | 2.9% + $0.30 per transaction | Standard Stripe fees |
