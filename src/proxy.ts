import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Next.js 16 Proxy for auth protection and security headers.
 * Uses cookie-based checks for fast, optimistic redirects.
 *
 * Note: This only checks for cookie existence, not validity.
 * Full session validation should be done in each protected page/route.
 */

// Protected routes that require authentication
const PROTECTED_ROUTES = ["/dashboard", "/chat", "/profile"];

/**
 * Add security headers to response
 */
function addSecurityHeaders(response: NextResponse): void {
  // Prevent clickjacking
  response.headers.set("X-Frame-Options", "DENY");

  // XSS protection
  response.headers.set("X-Content-Type-Options", "nosniff");

  // Referrer policy
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
}

/**
 * Add API-specific headers for tracing
 */
function addApiHeaders(request: NextRequest, response: NextResponse): void {
  // Get client IP for identification
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "anonymous";

  // Add request ID for tracing
  const requestId = crypto.randomUUID();
  response.headers.set("X-Request-ID", requestId);

  // Store IP in header for route handlers to use
  response.headers.set("X-Client-IP", ip);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check if this is a protected route
  const isProtectedRoute = PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  // For protected routes, check for session cookie
  if (isProtectedRoute) {
    const sessionCookie = getSessionCookie(request);

    // Optimistic redirect - cookie existence check only
    // Full validation happens in page components via auth.api.getSession()
    if (!sessionCookie) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  // Continue with the request
  const response = NextResponse.next();

  // Add security headers to all responses
  addSecurityHeaders(response);

  // Add API-specific headers
  if (pathname.startsWith("/api/")) {
    addApiHeaders(request, response);
  }

  return response;
}

export const config = {
  matcher: [
    // Match API routes
    "/api/:path*",
    // Match protected routes
    "/dashboard/:path*",
    "/chat/:path*",
    "/profile/:path*",
    // Match all pages for security headers (but not static files)
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
