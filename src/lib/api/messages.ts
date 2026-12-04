import { he } from "@/strings/he";

import { NETWORK_ERROR } from "./client";

/** A Hebrew message for an error code that a screen doesn't handle itself. */
export function messageFor(code: string): string {
  switch (code) {
    case "RATE_LIMITED":
      return he.common.rateLimited;
    case "UNAVAILABLE":
      return he.common.unavailable;
    case NETWORK_ERROR:
      return he.common.network;
    default:
      return Object.hasOwn(he.errors, code) ? he.errors[code as keyof typeof he.errors] : he.common.genericError;
  }
}
