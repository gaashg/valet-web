// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useMe } from "@/lib/me";

/** /api/me for screens that need a login. Without a session, go to /login. */
export function useMeOrLogin() {
  const state = useMe();
  const router = useRouter();
  useEffect(() => {
    if (state.status === "anonymous") router.replace("/login");
  }, [state.status, router]);
  return state;
}
