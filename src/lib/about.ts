// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { ApiResult, Schemas } from "@/lib/api/client";

// What /about shows: the license notices (AGPL section 5(d)), the credits that
// NOTICE requires in every user-facing interface (section 7(b)), and where to
// get the source of this copy (section 13).

export const COPYRIGHT = "Copyright (C) 2026 Gaash";
export const LICENSE_ID = "AGPL-3.0-or-later";
export const LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html";

export type Credit = { attribution: string; repository: string };

// Never remove or change these, in this copy or in any copy made from it.
export const WEB_CREDIT: Credit = {
  attribution: "Based on valet-web by gaashg",
  repository: "https://github.com/gaashg/valet-web",
};
export const API_CREDIT: Credit = {
  attribution: "Based on valet-api by gaashg",
  repository: "https://github.com/gaashg/valet-api",
};

/** The source of this web app. A modified copy sets NEXT_PUBLIC_SOURCE_CODE_URL. */
export const WEB_SOURCE_URL = process.env.NEXT_PUBLIC_SOURCE_CODE_URL || WEB_CREDIT.repository;

/** The server's source, as the server says (its SOURCE_CODE_URL), or the original. */
export function serverSourceUrl(answer: ApiResult<Schemas["AboutOut"]> | null): string {
  return answer?.ok && answer.data.source_url ? answer.data.source_url : API_CREDIT.repository;
}
