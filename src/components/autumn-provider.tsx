"use client";

import { AutumnProvider as Provider } from "autumn-js/react";

interface AutumnProviderProps {
  children: React.ReactNode;
}

/**
 * Autumn billing provider wrapper
 *
 * Provides access to Autumn hooks for managing subscriptions,
 * checking feature access, and handling checkout flows.
 *
 * Uses includeCredentials to pass auth cookies to the backend.
 */
export function AutumnProvider({ children }: AutumnProviderProps) {
  return (
    <Provider
      backendUrl="/api/autumn"
      includeCredentials
      suppressLogs
    >
      {children}
    </Provider>
  );
}
