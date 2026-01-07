# Autumn API Reference

Complete API documentation for all Autumn endpoints.

## Base URL

```
https://api.useautumn.com/v1
```

## Authentication

All requests require an Authorization header:

```
Authorization: Bearer am_sk_live_...
```

---

## POST /check

Check if a customer has access to a feature and get their usage balance.

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| customer_id | string | Yes | Unique customer identifier |
| feature_id | string | Yes | Feature to check access for |
| required_balance | integer | No | Minimum balance needed (default: 1) |
| with_preview | boolean | No | Return preview info for paywall display |
| send_event | boolean | No | Track usage in the same call |

### Request Example

```json
{
  "customer_id": "cus_123",
  "feature_id": "ai_tokens",
  "required_balance": 100
}
```

### Response

```json
{
  "allowed": true,
  "customer_id": "cus_123",
  "entity_id": null,
  "required_balance": 100,
  "balance": {
    "feature_id": "ai_tokens",
    "unlimited": false,
    "granted_balance": 1000,
    "purchased_balance": 500,
    "current_balance": 850,
    "usage": 650,
    "overage_allowed": true,
    "max_purchase": null,
    "reset": {
      "interval": "month",
      "interval_count": 1,
      "resets_at": 1735689600000
    },
    "plan_id": "pro_plan"
  }
}
```

### Balance Object Fields

| Field | Type | Description |
|-------|------|-------------|
| feature_id | string | The feature identifier |
| unlimited | boolean | Whether balance is unlimited |
| granted_balance | integer | Total granted balance |
| purchased_balance | integer | Balance from purchases |
| current_balance | integer | Current available balance |
| usage | integer | Total usage recorded |
| overage_allowed | boolean | Whether overage is permitted |
| max_purchase | integer/null | Maximum purchasable amount |
| reset.interval | string | Reset interval (e.g., "month") |
| reset.interval_count | integer | Number of intervals |
| reset.resets_at | integer | Timestamp when balance resets |
| plan_id | string | Customer's current plan ID |

---

## POST /track

Record usage events for metered features.

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| customer_id | string | Yes | Unique customer identifier |
| feature_id | string | Yes | Feature being used |
| value | integer | Yes | Amount of usage to track |
| idempotency_key | string | No | Unique key to prevent duplicate processing |
| entity_id | string | No | Entity ID (e.g., for per-seat billing) |
| entity_data | object | No | Additional entity data |
| overage_behavior | string | No | How to handle overage: "cap" or "allow" |

### Request Example

```json
{
  "customer_id": "cus_123",
  "feature_id": "ai_tokens",
  "value": 250,
  "idempotency_key": "req_abc123xyz"
}
```

### Response

```json
{
  "customer_id": "cus_123",
  "entity_id": null,
  "event_name": "ai_tokens",
  "value": 250,
  "balance": {
    "feature_id": "ai_tokens",
    "unlimited": false,
    "granted_balance": 1000,
    "purchased_balance": 0,
    "current_balance": 750,
    "usage": 250,
    "overage_allowed": false,
    "max_purchase": null,
    "reset": {
      "interval": "month",
      "interval_count": 1,
      "resets_at": 1735689600000
    },
    "plan_id": "pro_plan"
  }
}
```

---

## POST /attach

Handle purchase flows including new subscriptions, upgrades, and downgrades.

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| customer_id | string | Yes | Unique customer identifier |
| product_id | string | Yes | Product to attach |
| customer_data | object | No | Customer info for new customers |
| customer_data.name | string | No | Customer name |
| customer_data.email | string | No | Customer email |
| options | array | No | Product options (for credits, etc.) |
| invoice_immediately | boolean | No | Generate invoice immediately |

### Request Example - New Subscription

```json
{
  "customer_id": "cus_123",
  "product_id": "pro_plan",
  "customer_data": {
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

### Request Example - Credit Purchase

```json
{
  "customer_id": "cus_123",
  "product_id": "credits_package",
  "options": [
    {
      "feature_id": "ai_credits",
      "quantity": 10000
    }
  ]
}
```

### Response - Product Attached

```json
{
  "success": true,
  "customer_id": "cus_123",
  "product_ids": ["pro_plan"],
  "code": "product_attached",
  "message": "Product attached successfully",
  "checkout_url": null,
  "invoice": null
}
```

### Response - Checkout Required

```json
{
  "success": true,
  "customer_id": "cus_123",
  "product_ids": ["pro_plan"],
  "code": "checkout_required",
  "message": "Checkout required for payment",
  "checkout_url": "https://checkout.stripe.com/c/pay/cs_test_...",
  "invoice": null
}
```

### Response Codes

| Code | Description |
|------|-------------|
| product_attached | Product attached without checkout |
| checkout_required | Redirect to checkout_url for payment |
| upgrade_processed | Plan upgrade completed |
| downgrade_scheduled | Downgrade scheduled for next billing period |

---

## Error Responses

All endpoints return errors in this format:

```json
{
  "error": {
    "code": "invalid_customer",
    "message": "Customer not found"
  }
}
```

### Common Error Codes

| Code | Description |
|------|-------------|
| invalid_customer | Customer ID not found |
| invalid_feature | Feature ID not found |
| invalid_product | Product ID not found |
| insufficient_balance | Not enough credits/usage |
| rate_limited | Too many requests |
| unauthorized | Invalid or missing API key |
