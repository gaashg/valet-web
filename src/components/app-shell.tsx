// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import {
  BellIcon,
  Building2Icon,
  HistoryIcon,
  HouseIcon,
  InfoIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  SquareParkingIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";

import { LogoutButton } from "@/components/logout-button";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { adminBuilding } from "@/lib/admin";
import type { Schemas } from "@/lib/api/client";
import { firstName, initialOf, pathFor } from "@/lib/flow";
import { getInviteToken } from "@/lib/invite";
import { useMe } from "@/lib/me";
import { useUnread } from "@/lib/notifications";
import { syncPush } from "@/lib/push";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Me = Schemas["MeOut"];
const MeContext = createContext<Me | null>(null);

/** The logged-in, active resident. Only inside the app shell. */
export function useCurrentMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("useCurrentMe outside AppShell");
  return me;
}

// Design 12: a header with the profile circle and the bell, the screen, and
// four tabs at the bottom. Only active residents get here; everyone else is
// sent to the right step.
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const state = useMe();
  const target =
    state.status === "anonymous" ? "/welcome" : state.status === "ready" ? pathFor(state.me, getInviteToken() !== null) : null;

  useEffect(() => {
    if (target && target !== "/") router.replace(target);
  }, [target, router]);

  if (state.status === "error") return <ErrorState code={state.code} onRetry={state.reload} />;
  if (state.status !== "ready" || target !== "/") return <ScreenSkeleton />;

  return (
    <MeContext.Provider value={state.me}>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <Header me={state.me} />
        <main className="flex flex-1 flex-col gap-3.5 px-5 pt-1.5 pb-[calc(7rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
        <TabBar />
      </div>
    </MeContext.Provider>
  );
}

function Header({ me }: { me: Me }) {
  const name = firstName(me.full_name);
  const unread = useUnread();

  // Once per app start: re-send this phone's push subscription, if it has one.
  useEffect(() => {
    void syncPush();
  }, []);

  return (
    <header className="flex items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2.5">
      <div className="flex items-center gap-3">
        <Sheet>
          <SheetTrigger
            aria-label={he.header.profile}
            className="flex size-12 items-center justify-center rounded-full border-ink bg-primary text-[20px] font-bold"
          >
            <span aria-hidden>{initialOf(me.full_name)}</span>
          </SheetTrigger>
          <ProfileSheet me={me} />
        </Sheet>
        <h1 className="text-[25px] font-semibold">{name ? he.header.hello(name) : he.header.helloNoName}</h1>
      </div>
      <Link
        href="/notifications"
        aria-label={he.header.bell(unread)}
        className="relative flex size-12 text-foreground no-underline items-center justify-center rounded-small border-ink bg-surface shadow-hard-sm active:translate-y-[3px] active:shadow-none"
      >
        <BellIcon className="size-[22px]" strokeWidth={2.2} aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-1.5 -left-1.5 min-w-5 rounded-full border-2 border-ink bg-urgent px-1 text-[11px] leading-4 font-bold text-urgent-foreground"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
    </header>
  );
}

function ProfileSheet({ me }: { me: Me }) {
  const active = me.memberships.filter((m) => m.status === "active");
  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{me.full_name ?? he.profile.title}</SheetTitle>
        <SheetDescription>
          <bdi>{me.email}</bdi>
        </SheetDescription>
      </SheetHeader>
      {active.map((m) => (
        <p key={m.building_id} className="text-[15px]">
          <span className="font-semibold">{he.profile.buildings}: </span>
          {m.building_name}
          {m.spots.length > 0 && <> · {m.spots.map((label) => he.spot(label)).join(", ")}</>}
        </p>
      ))}
      <SheetClose asChild>
        <Button asChild variant="surface">
          <Link href="/settings">
            <SettingsIcon strokeWidth={2.6} aria-hidden />
            {he.profile.settingsLink}
          </Link>
        </Button>
      </SheetClose>
      <p className="text-[13px] text-muted-foreground">{he.profile.more}</p>
      {adminBuilding(me) && (
        <Button asChild variant="surface">
          <Link href="/admin">
            <Building2Icon strokeWidth={2.6} aria-hidden />
            {he.profile.adminLink}
          </Link>
        </Button>
      )}
      {me.is_system_admin && (
        <Button asChild variant="surface">
          <Link href="/system">
            <ShieldIcon strokeWidth={2.6} aria-hidden />
            {he.profile.systemLink}
          </Link>
        </Button>
      )}
      <SheetClose asChild>
        <Button asChild variant="surface">
          <Link href="/about">
            <InfoIcon strokeWidth={2.6} aria-hidden />
            {he.profile.aboutLink}
          </Link>
        </Button>
      </SheetClose>
      <LogoutButton />
    </SheetContent>
  );
}

const TABS = [
  { href: "/", label: he.nav.home, Icon: HouseIcon },
  { href: "/search", label: he.nav.search, Icon: SearchIcon },
  { href: "/my-spot", label: he.nav.mySpot, Icon: SquareParkingIcon },
  { href: "/history", label: he.nav.history, Icon: HistoryIcon },
] as const;

function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={he.nav.label}
      className="fixed inset-x-0 bottom-0 z-40 mx-auto grid w-full max-w-md grid-cols-4 rounded-t-card border-t-[3px] border-ink bg-surface px-2 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      {TABS.map(({ href, label, Icon }) => {
        const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-1 text-[12px] no-underline",
              current ? "font-bold text-foreground" : "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-[30px] items-center justify-center",
                current && "rounded-full border-2 border-ink bg-primary px-3.5",
              )}
            >
              <Icon className={current ? "size-5" : "size-[22px]"} strokeWidth={current ? 2.4 : 2.2} aria-hidden />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
