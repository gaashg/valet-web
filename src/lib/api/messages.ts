// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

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
