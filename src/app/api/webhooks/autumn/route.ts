import { NextResponse } from "next/server";

/**
 * POST /api/webhooks/autumn
 *
 * Handles webhook events from Autumn/Stripe for subscription lifecycle events.
 *
 * Configure this URL in your Autumn dashboard:
 * https://yourdomain.com/api/webhooks/autumn
 */
export async function POST(req: Request) {
  try {
    const payload = await req.json();
    const event = payload.event;

    switch (event) {
      case "customer.subscription.created":
        // Handle new subscription
        // Could update user record, send welcome email, etc.
        // TODO: Implement subscription created handler
        break;

      case "customer.subscription.updated":
        // Handle plan change (upgrade/downgrade)
        // TODO: Implement subscription updated handler
        break;

      case "customer.subscription.cancelled":
        // Handle cancellation
        // Could revoke access, send retention email, etc.
        // TODO: Implement subscription cancelled handler
        break;

      case "invoice.paid":
        // Handle successful payment
        // TODO: Implement invoice paid handler
        break;

      case "invoice.payment_failed":
        // Handle failed payment
        // Could notify user, retry, etc.
        console.warn("Payment failed for customer:", payload.customer_id);
        break;

      default:
        // Unhandled event type - this is expected for events we don't care about
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Autumn webhook error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
