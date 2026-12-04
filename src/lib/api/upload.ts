// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { api as defaultApi, run, type createApi } from "./client";

type Api = ReturnType<typeof createApi>;

/**
 * Upload one floor's plan. The image itself is the request body, with its
 * own type, so the server needs no multipart parser (design 7.2).
 */
export function uploadPlan(floor: string, image: Blob, client: Api = defaultApi) {
  return run(
    client.PUT("/api/admin/maps/floors/{floor}/image", {
      params: { path: { floor } },
      // The generated type says string; any BodyInit goes through as is.
      body: image as unknown as string,
      bodySerializer: (body) => body,
      headers: { "Content-Type": image.type },
    }),
  );
}
