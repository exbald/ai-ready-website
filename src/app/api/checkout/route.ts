import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { autumn } from "@/lib/autumn";

/**
 * POST /api/checkout
 *
 * Initiates a checkout session for a product.
 * Redirects to Stripe checkout if payment is required.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { productId } = await req.json();

    if (!productId) {
      return NextResponse.json(
        { error: "Product ID is required" },
        { status: 400 }
      );
    }

    // Check if Autumn is configured
    if (!autumn.isConfigured()) {
      return NextResponse.json(
        { error: "Payment system not configured" },
        { status: 503 }
      );
    }

    const customerData = session.user.name
      ? { name: session.user.name, email: session.user.email }
      : { email: session.user.email };

    const result = await autumn.attach(session.user.id, productId, customerData);

    if (result.checkout_url) {
      return NextResponse.json({ checkoutUrl: result.checkout_url });
    }

    // Product was attached without needing checkout (e.g., free plan)
    return NextResponse.json({
      success: true,
      message: result.message || "Product attached successfully",
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      { error: "Failed to process checkout" },
      { status: 500 }
    );
  }
}
