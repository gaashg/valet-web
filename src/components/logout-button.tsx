"use client";

import { LogOutIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { logout } from "@/lib/me";
import { he } from "@/strings/he";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="surface"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await logout();
        router.replace("/welcome");
      }}
    >
      <LogOutIcon strokeWidth={2.6} aria-hidden />
      {he.common.logout}
    </Button>
  );
}
