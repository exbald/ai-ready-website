/**
 * Autumn Billing Client
 *
 * Server-side client for interacting with the Autumn billing API.
 * Uses the three-function API: check, track, attach.
 *
 * @see https://docs.useautumn.com
 */

interface CheckResponse {
  allowed: boolean;
  balance?: {
    current_balance: number;
    usage: number;
    unlimited: boolean;
    reset?: string;
  };
}

interface TrackResponse {
  success: boolean;
}

interface AttachResponse {
  checkout_url?: string;
  code: "product_attached" | "checkout_required";
  message?: string;
}

interface CustomerData {
  name?: string;
  email: string;
}

class AutumnClient {
  private baseUrl = "https://api.useautumn.com/v1";
  private secretKey: string | undefined;

  constructor() {
    this.secretKey = process.env.AUTUMN_SECRET_KEY;
  }

  /**
   * Check if Autumn is configured
   */
  isConfigured(): boolean {
    return !!this.secretKey;
  }

  private async request<T>(endpoint: string, body: object): Promise<T> {
    if (!this.secretKey) {
      throw new Error("AUTUMN_SECRET_KEY not configured");
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Autumn API error: ${response.status} - ${error}`);
    }

    return response.json() as Promise<T>;
  }

  /**
   * Check if a customer has access to a feature
   *
   * @param customerId - The user/customer ID
   * @param featureId - The feature to check (e.g., "scans", "ai-analysis")
   * @param requiredBalance - Optional minimum balance required
   * @returns Whether access is allowed and current balance
   */
  async check(
    customerId: string,
    featureId: string,
    requiredBalance?: number
  ): Promise<CheckResponse> {
    // If Autumn is not configured, allow access (for development)
    if (!this.isConfigured()) {
      return { allowed: true };
    }

    return this.request<CheckResponse>("/check", {
      customer_id: customerId,
      feature_id: featureId,
      ...(requiredBalance && { required_balance: requiredBalance }),
    });
  }

  /**
   * Track usage for a feature
   *
   * @param customerId - The user/customer ID
   * @param featureId - The feature to track usage for
   * @param value - The usage value to track
   * @param idempotencyKey - Optional key to prevent duplicate tracking
   */
  async track(
    customerId: string,
    featureId: string,
    value: number,
    idempotencyKey?: string
  ): Promise<TrackResponse> {
    // If Autumn is not configured, skip tracking
    if (!this.isConfigured()) {
      return { success: true };
    }

    return this.request<TrackResponse>("/track", {
      customer_id: customerId,
      feature_id: featureId,
      value,
      ...(idempotencyKey && { idempotency_key: idempotencyKey }),
    });
  }

  /**
   * Attach a product to a customer (initiate checkout)
   *
   * @param customerId - The user/customer ID
   * @param productId - The product to attach (e.g., "pro")
   * @param customerData - Optional customer data for new customers
   * @returns Checkout URL if payment is required
   */
  async attach(
    customerId: string,
    productId: string,
    customerData?: CustomerData
  ): Promise<AttachResponse> {
    if (!this.isConfigured()) {
      throw new Error("AUTUMN_SECRET_KEY not configured - cannot process payments");
    }

    return this.request<AttachResponse>("/attach", {
      customer_id: customerId,
      product_id: productId,
      ...(customerData && { customer_data: customerData }),
    });
  }

  /**
   * Get customer's subscription status
   * Used to determine if user is on paid tier
   *
   * @param customerId - The user/customer ID
   * @returns Whether the customer is on a paid plan
   */
  async isPaidCustomer(customerId: string): Promise<boolean> {
    if (!this.isConfigured()) {
      return false;
    }

    try {
      // Check access to a paid-only feature to determine subscription status
      const result = await this.check(customerId, "ai-analysis");
      return result.allowed;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const autumn = new AutumnClient();
