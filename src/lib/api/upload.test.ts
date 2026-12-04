// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApi } from "@/lib/api/client";
import { uploadPlan } from "@/lib/api/upload";
import { setSession } from "@/lib/session";
import { installBrowserStorage } from "@/test/storage";

describe("uploadPlan", () => {
  let request: Request | null = null;

  beforeEach(() => {
    installBrowserStorage();
    setSession({
      access_token: "token",
      refresh_token: "refresh",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      aal: "aal2",
      mfa_factor_id: "f1",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        request = new Request(input, init);
        return new Response(JSON.stringify({ id: "m1" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    request = null;
  });

  it("sends the image bytes as the body, with their type and the token", async () => {
    const bytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3]);
    const result = await uploadPlan("מרתף -1", new Blob([bytes], { type: "image/webp" }), createApi("http://app.test"));

    expect(result.ok).toBe(true);
    expect(request).not.toBeNull();
    const sent = request!;
    expect(sent.method).toBe("PUT");
    expect(new URL(sent.url).pathname).toBe(`/api/admin/maps/floors/${encodeURIComponent("מרתף -1")}/image`);
    expect(sent.headers.get("Content-Type")).toBe("image/webp");
    expect(sent.headers.get("Authorization")).toBe("Bearer token");
    expect(new Uint8Array(await sent.arrayBuffer())).toEqual(bytes);
  });
});
