// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import Link from "next/link";

import { ScreenTitle } from "@/components/manage-shell";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

const loadDashboard = () => run(api.GET("/api/admin/dashboard"));

// Design 12.6: the committee's overview, with what needs attention first.
export default function AdminDashboardPage() {
  const { state, reload } = useLoad(loadDashboard);
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const d = state.data;
  const tiles = [
    { label: he.admin.dashboard.pending, value: d.pending_members, alert: d.pending_members > 0 },
    { label: he.admin.dashboard.overstays, value: d.overstays, alert: d.overstays > 0 },
    { label: he.admin.dashboard.activeMembers, value: d.active_members },
    { label: he.admin.dashboard.activeSpots, value: d.active_spots },
    { label: he.admin.dashboard.bookedToday, value: d.booked_today },
    { label: he.admin.dashboard.openRequests, value: d.open_requests },
  ];
  return (
    <>
      <ScreenTitle>{he.admin.nav.dashboard}</ScreenTitle>
      <dl className="grid grid-cols-2 gap-3">
        {tiles.map(({ label, value, alert }) => (
          <div
            key={label}
            className={cn("flex flex-col gap-1 rounded-card border-ink p-4 shadow-hard-md", alert ? "bg-primary" : "bg-surface")}
          >
            <dt className="text-[13px] font-semibold">{label}</dt>
            <dd className="text-[32px] leading-none font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {d.pending_members > 0 && (
        <Button asChild size="lg">
          <Link href="/admin/members">{he.admin.dashboard.reviewPending}</Link>
        </Button>
      )}
      <Button asChild variant="surface" size="lg">
        <Link href="/admin/members?invite=1">{he.admin.dashboard.inviteResident}</Link>
      </Button>
    </>
  );
}
