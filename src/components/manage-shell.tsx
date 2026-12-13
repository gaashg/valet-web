// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";

import { BuildingNameForm } from "@/components/admin/building-name";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { MfaGate } from "@/components/mfa-gate";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { adminBuilding } from "@/lib/admin";
import { api, run, type Schemas } from "@/lib/api/client";
import { useMeOrLogin } from "@/lib/guards";
import { leaveQuestion } from "@/lib/leave-guard";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Area = "building" | "system";
type Manage = { me: Schemas["MeOut"]; buildingName: string | null };

const ManageContext = createContext<Manage | null>(null);

/** The admin and their building. Only inside ManageShell. */
export function useManage(): Manage {
  const value = useContext(ManageContext);
  if (!value) throw new Error("useManage outside ManageShell");
  return value;
}

const BUILDING_TABS = [
  { href: "/admin", label: he.admin.nav.dashboard },
  { href: "/admin/members", label: he.admin.nav.members },
  { href: "/admin/spots", label: he.admin.nav.spots },
  { href: "/admin/maps", label: he.admin.nav.maps },
  { href: "/admin/messages", label: he.admin.nav.messages },
  { href: "/admin/settings", label: he.admin.nav.settings },
] as const;

/**
 * The frame of the building-admin and system-admin screens: only the right
 * role gets in, and only with a two-factor session (design 6.2). The server
 * checks both again on every call.
 */
export function ManageShell({ area, children }: { area: Area; children: React.ReactNode }) {
  const state = useMeOrLogin();
  const router = useRouter();
  // A screen with unsaved work (useLeaveGuard) asks before its links move on (CR-15).
  const [leaving, setLeaving] = useState<{ href: string; question: string } | null>(null);
  const guard = (href: string) => (event: { preventDefault: () => void }) => {
    const question = leaveQuestion();
    if (!question) return;
    event.preventDefault();
    setLeaving({ href, question });
  };

  if (state.status === "error") return <ErrorState code={state.code} onRetry={state.reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;

  const me = state.me;
  const building = adminBuilding(me);
  const allowed = area === "building" ? building !== null : me.is_system_admin;
  const title = area === "building" ? he.admin.title : he.system.title;

  let body: React.ReactNode;
  if (!allowed) body = <Notice>{area === "building" ? he.admin.notAdmin : he.system.notSystemAdmin}</Notice>;
  else if (me.aal !== "aal2") body = <MfaGate onVerified={state.reload} />;
  // An admin's code counts for 2 hours (open issue 21): then the gate asks for a new one.
  else if (me.mfa_stale) body = <MfaGate onVerified={state.reload} why={he.mfa.whyStale} />;
  else
    body = (
      <ManageContext.Provider value={{ me, buildingName: building?.building_name ?? null }}>
        {area === "building" ? (
          <NameGate>
            <ManageTabs guard={guard} />
            {children}
          </NameGate>
        ) : (
          children
        )}
      </ManageContext.Provider>
    );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex items-center gap-3 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2.5">
        <Link
          href="/"
          onNavigate={guard("/")}
          aria-label={he.admin.backToApp}
          title={he.admin.backToApp}
          className="flex size-12 shrink-0 items-center justify-center rounded-small border-ink bg-surface shadow-hard-sm active:translate-y-[3px] active:shadow-none"
        >
          <ArrowRightIcon className="size-6" strokeWidth={2.6} aria-hidden />
        </Link>
        <div className="min-w-0">
          <h1 className="text-[23px] leading-tight font-bold">{title}</h1>
          {area === "building" && building && (
            <p className="truncate text-[13px] text-muted-foreground">{building.building_name}</p>
          )}
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-4 px-5 pt-1.5 pb-[calc(2rem+env(safe-area-inset-bottom))]">{body}</main>
      <ConfirmSheet
        question={leaving?.question ?? null}
        confirmLabel={he.admin.leave}
        onConfirm={() => {
          if (leaving) router.push(leaving.href);
          setLeaving(null);
        }}
        onCancel={() => setLeaving(null)}
      />
    </div>
  );
}

const loadBuilding = () => run(api.GET("/api/admin/building"));

/** A new building's first step: its admin names it (2026-12-11). Then the admin area. */
function NameGate({ children }: { children: React.ReactNode }) {
  const { state, reload, set } = useLoad(loadBuilding, { refresh: "off" });
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  // An API from before the name step sends no `named`: it never asks.
  if (state.data.named !== false) return <>{children}</>;
  return (
    <>
      <ScreenTitle>{he.admin.name.title}</ScreenTitle>
      <BuildingNameForm building={state.data} first onSaved={set} />
    </>
  );
}

type Guard = (href: string) => (event: { preventDefault: () => void }) => void;

function ManageTabs({ guard }: { guard: Guard }) {
  const pathname = usePathname();
  return (
    <nav aria-label={he.admin.nav.label} className="-mx-5 overflow-x-auto px-5 pb-1">
      <ul className="flex gap-2">
        {BUILDING_TABS.map(({ href, label }) => {
          const current = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                onNavigate={guard(href)}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center rounded-full border-ink px-4 text-[15px] font-semibold whitespace-nowrap no-underline",
                  current ? "bg-primary shadow-none" : "bg-surface shadow-hard-sm",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** A screen heading with an optional action beside it. */
export function ScreenTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[21px] font-bold">{children}</h2>
      {action}
    </div>
  );
}
