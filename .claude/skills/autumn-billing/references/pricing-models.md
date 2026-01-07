# Pricing Models with Autumn

Implementing various pricing models using Autumn's three-function API.

## Table of Contents

1. [Subscription Plans](#subscription-plans)
2. [Credit Systems](#credit-systems)
3. [Usage-Based Billing](#usage-based-billing)
4. [Hybrid Models](#hybrid-models)
5. [Per-Seat Pricing](#per-seat-pricing)
6. [Freemium with Limits](#freemium-with-limits)

---

## Subscription Plans

Traditional monthly/annual subscription tiers.

### Dashboard Setup

Create products in Autumn dashboard:
- `free_plan` - Free tier
- `pro_plan` - $29/month
- `enterprise_plan` - $99/month

### Implementation

```typescript
// Check current plan
const { balance } = await autumn.check(userId, "plan_access");
const currentPlan = balance.plan_id; // "free_plan", "pro_plan", etc.

// Feature gating by plan
const { allowed } = await autumn.check(userId, "advanced_analytics");
if (!allowed) {
  return { error: "Upgrade to Pro for advanced analytics" };
}

// Upgrade flow
const result = await autumn.attach(userId, "pro_plan");
if (result.checkout_url) {
  // Redirect to Stripe Checkout
  redirect(result.checkout_url);
}
```

### Upgrade/Downgrade Handling

Autumn automatically handles:
- Proration for mid-cycle upgrades
- Scheduled downgrades at period end
- Plan changes without requiring new checkout

```typescript
// Upgrade (immediate with proration)
await autumn.attach(userId, "enterprise_plan");

// Downgrade (scheduled for next billing period)
await autumn.attach(userId, "free_plan");
```

---

## Credit Systems

One-time credit purchases that don't expire.

### Dashboard Setup

Create credit products:
- `credits_100` - 100 credits for $10
- `credits_500` - 500 credits for $40
- `credits_1000` - 1000 credits for $70

### Implementation

```typescript
// Check credit balance
const { balance } = await autumn.check(userId, "credits");
console.log(`Credits remaining: ${balance.current_balance}`);

// Use credits
const { allowed } = await autumn.check(userId, "credits", 50);
if (!allowed) {
  return { error: "Insufficient credits. Please purchase more." };
}

// Deduct credits after operation
await autumn.track(userId, "credits", 50);

// Purchase more credits
const result = await autumn.attach(userId, "credits_500", {
  options: [{ feature_id: "credits", quantity: 500 }]
});
```

### Top-Up Button Component

```tsx
function CreditTopUp() {
  const packages = [
    { id: "credits_100", amount: 100, price: "$10" },
    { id: "credits_500", amount: 500, price: "$40" },
    { id: "credits_1000", amount: 1000, price: "$70" },
  ];

  const handlePurchase = async (productId: string) => {
    const res = await fetch("/api/checkout", {
      method: "POST",
      body: JSON.stringify({ productId }),
    });
    const { checkoutUrl } = await res.json();
    if (checkoutUrl) window.location.href = checkoutUrl;
  };

  return (
    <div>
      {packages.map((pkg) => (
        <Button key={pkg.id} onClick={() => handlePurchase(pkg.id)}>
          {pkg.amount} credits - {pkg.price}
        </Button>
      ))}
    </div>
  );
}
```

---

## Usage-Based Billing

Pay-as-you-go pricing based on actual usage.

### Dashboard Setup

Create usage-based feature:
- `api_calls` - $0.001 per call
- `storage_gb` - $0.10 per GB/month
- `compute_minutes` - $0.05 per minute

### Implementation

```typescript
// Track usage after each operation
async function processApiRequest(userId: string, request: Request) {
  // Process the request
  const result = await handleRequest(request);

  // Track the API call
  await autumn.track(userId, "api_calls", 1, `api_${Date.now()}`);

  return result;
}

// Track with idempotency for retries
async function processWithRetry(userId: string, requestId: string) {
  await autumn.track(userId, "api_calls", 1, requestId);
}

// Check usage limits
const { balance } = await autumn.check(userId, "api_calls");
if (balance.current_balance <= 0 && !balance.overage_allowed) {
  return { error: "Usage limit reached" };
}
```

### Overage Handling

```typescript
// Allow overage (charge extra for over-limit usage)
await autumn.track(userId, "api_calls", 100, undefined, {
  overage_behavior: "allow"
});

// Cap at limit (reject requests over limit)
await autumn.track(userId, "api_calls", 100, undefined, {
  overage_behavior: "cap"
});
```

---

## Hybrid Models

Combine subscriptions with usage-based features.

### Dashboard Setup

- `starter_plan` - $19/month, includes 1000 AI tokens
- `pro_plan` - $49/month, includes 10000 AI tokens
- `ai_tokens` - Usage-based feature, $0.001 per token overage

### Implementation

```typescript
// Check if user has tokens (included or purchased)
const { allowed, balance } = await autumn.check(userId, "ai_tokens", tokensNeeded);

if (!allowed) {
  // Show upgrade or purchase options
  return {
    error: "Insufficient tokens",
    options: {
      upgrade: balance.plan_id === "starter_plan",
      purchase: true,
    }
  };
}

// Process and track
const result = await generateText(prompt);
await autumn.track(userId, "ai_tokens", result.tokensUsed);

// Return result with usage info
return {
  result: result.text,
  tokensUsed: result.tokensUsed,
  tokensRemaining: balance.current_balance - result.tokensUsed,
};
```

---

## Per-Seat Pricing

Charge per team member or user seat.

### Dashboard Setup

- `team_plan` - $10/seat/month
- `seats` - Feature with entity tracking

### Implementation

```typescript
// Add a new seat (team member)
await autumn.track(userId, "seats", 1, undefined, {
  entity_id: newMemberId,
  entity_data: {
    name: memberName,
    email: memberEmail,
  }
});

// Remove a seat
await autumn.track(userId, "seats", -1, undefined, {
  entity_id: memberId
});

// Check seat count
const { balance } = await autumn.check(userId, "seats");
const currentSeats = balance.usage;
const maxSeats = balance.granted_balance;

if (currentSeats >= maxSeats) {
  return { error: "Seat limit reached. Purchase more seats to add members." };
}
```

---

## Freemium with Limits

Free tier with strict limits, paid tiers with higher limits.

### Dashboard Setup

- `free_plan` - 100 requests/month, 1 project
- `pro_plan` - 10000 requests/month, unlimited projects
- `requests` - Feature with monthly reset
- `projects` - Feature for project count

### Implementation

```typescript
// Check request limit
const { allowed, balance } = await autumn.check(userId, "requests");

if (!allowed) {
  const resetDate = new Date(balance.reset.resets_at);
  return {
    error: "Request limit reached",
    resetsAt: resetDate.toISOString(),
    upgradeUrl: "/pricing",
  };
}

// Track request
await autumn.track(userId, "requests", 1);

// Check project limit before creation
const { allowed: canCreate } = await autumn.check(userId, "projects");
if (!canCreate) {
  return { error: "Project limit reached. Upgrade to create more projects." };
}

// Track project creation
await autumn.track(userId, "projects", 1);
```

### Usage Display Component

```tsx
function UsageDisplay({ featureId }: { featureId: string }) {
  const [usage, setUsage] = useState<Balance | null>(null);

  useEffect(() => {
    fetch(`/api/usage?feature=${featureId}`)
      .then(res => res.json())
      .then(data => setUsage(data.balance));
  }, [featureId]);

  if (!usage) return <Skeleton />;

  const percentage = usage.unlimited
    ? 0
    : (usage.usage / usage.granted_balance) * 100;

  return (
    <div>
      <Progress value={percentage} />
      <p>
        {usage.unlimited
          ? "Unlimited"
          : `${usage.usage} / ${usage.granted_balance} used`}
      </p>
      {usage.reset && (
        <p>Resets {new Date(usage.reset.resets_at).toLocaleDateString()}</p>
      )}
    </div>
  );
}
```
