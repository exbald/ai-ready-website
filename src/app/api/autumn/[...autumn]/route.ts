import { headers } from "next/headers";
import { autumnHandler } from "autumn-js/next";
import { auth } from "@/lib/auth";

/**
 * Autumn API handler for client-side billing operations
 *
 * This catch-all route handles requests from the AutumnProvider
 * and React hooks (useCustomer, usePaywall, etc.)
 */
const autumnConfig = {
  identify: async () => {
    try {
      const session = await auth.api.getSession({ headers: await headers() });

      if (!session?.user) {
        return null;
      }

      const customerData = session.user.name
        ? { name: session.user.name, email: session.user.email }
        : { email: session.user.email };

      return {
        customerId: session.user.id,
        customerData,
      };
    } catch {
      return null;
    }
  },
  ...(process.env.AUTUMN_SECRET_KEY && { secretKey: process.env.AUTUMN_SECRET_KEY }),
};

export const { GET, POST } = autumnHandler(autumnConfig);
