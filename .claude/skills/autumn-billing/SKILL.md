---
name: autumn-billing
description: Integrate Autumn billing platform for subscriptions, usage-based pricing, credits, and paywalls in Next.js applications. Use this skill when implementing billing features including: (1) Setting up Autumn SDK and AutumnProvider, (2) Checking feature access with /check endpoint, (3) Tracking usage with /track endpoint, (4) Creating checkout flows with /attach endpoint, (5) Implementing paywalls and entitlement gates, (6) Managing subscriptions, upgrades, and downgrades, (7) Credit systems and usage-based billing, (8) Handling Autumn webhooks for subscription events. Autumn abstracts Stripe complexity with a simple three-function API.
---

# Autumn Billing Integration

Autumn is an open-source billing layer between Stripe and your application. It provides a simple three-function API (`/check`, `/track`, `/attach`) that handles subscriptions, credit systems, usage-based models, and custom pricing without managing webhooks or payment complexities.

## Installation

```bash
npm install autumn-js
```

## Environment Variables

```env
AUTUMN_SECRET_KEY=am_sk_live_...  # Server-side API key
NEXT_PUBLIC_AUTUMN_PUBLISHABLE_KEY=am_pk_live_...  # Client-side key (optional)
```

## Core API - The Three Functions

All billing logic can be implemented through three endpoints:

### 1. `/check` - Verify Access & Entitlements

Check if a customer has access to a feature and get their balance:

```typescript
// Server-side: src/lib/autumn.ts
const response = await fetch('https://api.useautumn.com/v1/check', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${process.env.AUTUMN_SECRET_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    customer_id: userId,
    feature_id: 'ai_tokens',
    required_balance: 100,  // Optional: minimum balance needed
  }),
});

const { allowed, balance } = await response.json();
// allowed: boolean - whether customer can access
// balance: { current_balance, usage, unlimited, reset, ... }
```

### 2. `/track` - Record Usage Events

Track usage for metered features:

```typescript
await fetch('https://api.useautumn.com/v1/track', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${process.env.AUTUMN_SECRET_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    customer_id: userId,
    feature_id: 'ai_tokens',
    value: 250,
    idempotency_key: `req_${requestId}`,  // Optional: prevent duplicate charges
  }),
});
```

### 3. `/attach` - Handle Purchases & Subscriptions

Initiate checkout, upgrades, or downgrades:

```typescript
const response = await fetch('https://api.useautumn.com/v1/attach', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${process.env.AUTUMN_SECRET_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    customer_id: userId,
    product_id: 'pro_plan',
    customer_data: {  // Optional: for new customers
      name: 'John Doe',
      email: 'john@example.com',
    },
  }),
});

const { checkout_url, code } = await response.json();
// checkout_url: Stripe Checkout URL if payment needed
// code: 'product_attached' | 'checkout_required'
```

## React Integration with AutumnProvider

Wrap your app with AutumnProvider for client-side hooks:

```tsx
// src/components/autumn-provider.tsx
"use client";
import { AutumnProvider } from "autumn-js/react";

export function AutumnWrapper({ children }: { children: React.ReactNode }) {
  return (
    <AutumnProvider
      publishableKey={process.env.NEXT_PUBLIC_AUTUMN_PUBLISHABLE_KEY}
    >
      {children}
    </AutumnProvider>
  );
}
```

## Implementation Patterns

### Server-Side Autumn Client

Create a reusable Autumn client:

```typescript
// src/lib/autumn.ts
class AutumnClient {
  private baseUrl = 'https://api.useautumn.com/v1';
  private secretKey: string;

  constructor() {
    const key = process.env.AUTUMN_SECRET_KEY;
    if (!key) throw new Error('AUTUMN_SECRET_KEY not set');
    this.secretKey = key;
  }

  private async request(endpoint: string, body: object) {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`Autumn API error: ${response.status}`);
    }
    return response.json();
  }

  async check(customerId: string, featureId: string, requiredBalance?: number) {
    return this.request('/check', {
      customer_id: customerId,
      feature_id: featureId,
      ...(requiredBalance && { required_balance: requiredBalance }),
    });
  }

  async track(customerId: string, featureId: string, value: number, idempotencyKey?: string) {
    return this.request('/track', {
      customer_id: customerId,
      feature_id: featureId,
      value,
      ...(idempotencyKey && { idempotency_key: idempotencyKey }),
    });
  }

  async attach(customerId: string, productId: string, customerData?: { name: string; email: string }) {
    return this.request('/attach', {
      customer_id: customerId,
      product_id: productId,
      ...(customerData && { customer_data: customerData }),
    });
  }
}

export const autumn = new AutumnClient();
```

### Feature Gating in Server Components

```typescript
// src/app/premium-feature/page.tsx
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { autumn } from "@/lib/autumn";

export default async function PremiumFeaturePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { allowed, balance } = await autumn.check(session.user.id, "premium_feature");

  if (!allowed) {
    return (
      <div>
        <h1>Premium Feature</h1>
        <p>Upgrade to access this feature.</p>
        <UpgradeButton />
      </div>
    );
  }

  return (
    <div>
      <h1>Premium Feature</h1>
      <p>Remaining credits: {balance.current_balance}</p>
      {/* Feature content */}
    </div>
  );
}
```

### Usage Tracking in API Routes

```typescript
// src/app/api/generate/route.ts
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { autumn } from "@/lib/autumn";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { prompt } = await req.json();
  const estimatedTokens = Math.ceil(prompt.length / 4);

  // Check if user has enough credits
  const { allowed } = await autumn.check(
    session.user.id,
    "ai_tokens",
    estimatedTokens
  );

  if (!allowed) {
    return NextResponse.json(
      { error: "Insufficient credits", upgrade: true },
      { status: 402 }
    );
  }

  // Process the request...
  const result = await generateAIResponse(prompt);
  const actualTokens = result.usage.total_tokens;

  // Track actual usage
  await autumn.track(
    session.user.id,
    "ai_tokens",
    actualTokens,
    `gen_${Date.now()}_${session.user.id}`
  );

  return NextResponse.json({ result: result.text });
}
```

### Checkout Flow

```typescript
// src/app/api/checkout/route.ts
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { autumn } from "@/lib/autumn";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { productId } = await req.json();

  const result = await autumn.attach(session.user.id, productId, {
    name: session.user.name || "",
    email: session.user.email,
  });

  if (result.checkout_url) {
    return NextResponse.json({ checkoutUrl: result.checkout_url });
  }

  return NextResponse.json({ success: true, message: result.message });
}
```

### Client-Side Upgrade Button

```tsx
// src/components/upgrade-button.tsx
"use client";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export function UpgradeButton({ productId = "pro_plan" }: { productId?: string }) {
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await response.json();

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={handleUpgrade} disabled={loading}>
      {loading ? "Loading..." : "Upgrade to Pro"}
    </Button>
  );
}
```

## Webhook Handling

For subscription lifecycle events, handle Autumn webhooks:

```typescript
// src/app/api/webhooks/autumn/route.ts
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const payload = await req.json();
  const event = payload.event;

  switch (event) {
    case "customer.subscription.created":
      // Handle new subscription
      break;
    case "customer.subscription.updated":
      // Handle plan change
      break;
    case "customer.subscription.cancelled":
      // Handle cancellation
      break;
    case "invoice.paid":
      // Handle successful payment
      break;
  }

  return NextResponse.json({ received: true });
}
```

## Advanced Patterns

See reference files for:
- **api-reference.md**: Complete API documentation for all endpoints
- **pricing-models.md**: Implementing subscriptions, credits, usage-based, and hybrid models

## Critical Requirements

1. **Always use server-side API calls** - Never expose AUTUMN_SECRET_KEY to client
2. **Implement idempotency** - Use idempotency_key for track calls to prevent duplicate charges
3. **Handle errors gracefully** - Check API responses and provide user-friendly fallbacks
4. **Use customer_id consistently** - Map to your user ID (typically session.user.id)
5. **Configure products in Autumn dashboard** - product_id and feature_id must match dashboard
