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
