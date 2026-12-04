// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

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
