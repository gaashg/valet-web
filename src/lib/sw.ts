// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/** The service worker's URL. ?v= names the build's caches, and a new build's value
 * installs the worker again, which drops the previous build's files (CR-11). Every
 * register() uses it: two URLs for one scope would swap the worker back and forth. */
export const SW_URL = `/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID ?? "dev"}`;

export const SW_OPTIONS: RegistrationOptions = { scope: "/", updateViaCache: "none" };
