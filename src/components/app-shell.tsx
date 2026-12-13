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
  MenuIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  SquareParkingIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";

import { LogoutButton } from "@/components/logout-button";
import { MfaGate } from "@/components/mfa-gate";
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
import { adminBuilding, adminNeedsSecondFactor } from "@/lib/admin";
import type { Schemas } from "@/lib/api/client";
import { firstName, pathFor } from "@/lib/flow";
import { clearInviteToken, getInviteToken } from "@/lib/invite";
import { useMe } from "@/lib/me";
import { useUnread } from "@/lib/notifications";
import { syncPush } from "@/lib/push";
import { needsSecondFactor, useSession } from "@/lib/session";
import { useTheme } from "@/lib/use-theme";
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
  const session = useSession();
  const target =
    state.status === "anonymous" ? "/welcome" : state.status === "ready" ? pathFor(state.me, getInviteToken() !== null) : null;

  useEffect(() => {
    if (target && target !== "/") router.replace(target);
    // An active resident has no use for an invite kept here: the next signup on this
    // browser mustn't accept it (CR-10).
    if (target === "/") clearInviteToken();
  }, [target, router]);

  // An email link logged in someone with a second factor: the code comes first (CR-5).
  // An admin needs one in every session, and sets it up here if there is none yet: the
  // API refuses their one-step session everywhere (open issue 16).
  const admin = state.status === "ready" && adminNeedsSecondFactor(state.me);
  if (needsSecondFactor(session) || admin) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 p-5">
        <MfaGate onVerified={state.reload} why={admin ? he.mfa.whyAdmin : undefined} />
        <LogoutButton className="self-center" />
      </main>
    );
  }
  if (state.status === "error") return <ErrorState code={state.code} onRetry={state.reload} />;
  if (state.status !== "ready" || target !== "/") return <ScreenSkeleton />;

  return (
    <MeContext.Provider value={state.me}>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <Header me={state.me} />
        {/* The 70s stripes run under the header and down the side: the screen leaves them room. */}
        <main className="flex flex-1 flex-col gap-3.5 px-5 pt-1.5 pb-[calc(7rem+env(safe-area-inset-bottom))] seventies:relative seventies:isolate seventies:gap-3 seventies:pt-[58px] seventies:pe-[58px] meter:pt-2">
          <SeventiesStripes />
          {children}
        </main>
        <TabBar />
      </div>
    </MeContext.Provider>
  );
}

/**
 * "שנות ה-70"'s three stripes (design 11.3, docs/mockups/home-70s.html): mustard,
 * orange and red, from under the header to the side and down the whole screen.
 * Shown only in that theme, by CSS. Behind the screen's content (main is isolated).
 */
function SeventiesStripes() {
  const stripe = "absolute -start-5 -bottom-5 border-t-10 border-e-10";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden seventies:block">
      <div className={cn(stripe, "end-2 top-2 rounded-se-[72px] border-stripe-1")} />
      <div className={cn(stripe, "end-[22px] top-[22px] rounded-se-[58px] border-stripe-2")} />
      <div className={cn(stripe, "end-9 top-9 rounded-se-[44px] border-stripe-3")} />
    </div>
  );
}

function Header({ me }: { me: Me }) {
  const name = firstName(me.full_name);
  const unread = useUnread();
  const toy = useTheme() === "toy";

  // Once per app start, and per person: re-send this phone's push subscription, if it's theirs.
  const userId = me.user_id;
  useEffect(() => {
    void syncPush(userId);
  }, [userId]);

  // The toy theme's header buttons are rounded squares with a hard shadow; the other
  // themes draw them as rings in the page's ink (docs/mockups/home-toy-v3.html).
  const tool = cn(
    "relative flex size-12 shrink-0 items-center justify-center text-foreground no-underline",
    toy
      ? "rounded-small border-ink bg-surface shadow-hard-sm active:translate-y-[3px] active:shadow-none"
      : "rounded-full border-2 border-foreground meter:bg-surface",
  );

  return (
    <header className="flex items-center justify-between gap-2 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <Sheet>
          <SheetTrigger
            aria-label={he.header.profile}
            title={he.header.profile}
            className={cn(
              "flex size-12 shrink-0 items-center justify-center border-ink bg-primary seventies:bg-accent meter:bg-secondary meter:text-secondary-foreground",
              toy ? "rounded-small shadow-hard-sm active:translate-y-[3px] active:shadow-none" : "rounded-full",
            )}
          >
            <MenuIcon className="size-6" strokeWidth={2.6} aria-hidden />
          </SheetTrigger>
          <ProfileSheet me={me} />
        </Sheet>
        {/* A greeting, not the screen's title: each screen has its own h1 (CR-24). */}
        <p className="truncate text-[25px] font-semibold ticket:text-[28px] seventies:text-[27px] seventies:tracking-[-0.5px] meter:text-[30px] meter:leading-none">{name ? he.header.hello(name) : he.header.helloNoName}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <Link href="/notifications" aria-label={he.header.bell(unread)} title={he.header.bell(unread)} className={tool}>
          <BellIcon className="size-[22px]" strokeWidth={2.2} aria-hidden />
          {unread > 0 &&
            (!toy ? (
              <span
                aria-hidden
                className="absolute top-0 end-0 size-3 rounded-full border-2 border-background bg-urgent seventies:bg-primary"
              />
            ) : (
              <span
                aria-hidden
                className="absolute -top-1.5 -end-1.5 min-w-5 rounded-full border-2 border-ink bg-urgent px-1 text-[11px] leading-4 font-bold text-urgent-foreground"
              >
                {unread > 99 ? "99+" : unread}
              </span>
            ))}
        </Link>
        <Link href="/search" aria-label={he.header.search} title={he.header.search} className={tool}>
          <SearchIcon className="size-[22px]" strokeWidth={2.4} aria-hidden />
        </Link>
      </div>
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
  const theme = useTheme();
  const toy = theme === "toy";
  return (
    <nav
      aria-label={he.nav.label}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 mx-auto grid w-full max-w-md grid-cols-4 bg-nav px-2 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]",
        toy ? "rounded-t-card border-t-[3px] border-ink" : "pt-2.5",
      )}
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
              current ? "font-bold text-nav-active seventies:font-extrabold meter:font-extrabold" : "text-nav-foreground",
            )}
          >
            {!toy ? (
              <Icon className="size-[22px]" strokeWidth={current ? 2.2 : 2} aria-hidden />
            ) : (
              <span
                className={cn(
                  "flex h-[30px] items-center justify-center",
                  current && "rounded-full border-2 border-ink bg-primary px-3.5",
                )}
              >
                <Icon className={current ? "size-5" : "size-[22px]"} strokeWidth={current ? 2.4 : 2.2} aria-hidden />
              </span>
            )}
            {label}
            {/* The ticket marks the current tab with a short dotted line, the 70s with its stripes, the meter with a dot. */}
            {theme === "ticket" && current && <span aria-hidden className="w-4 border-t-[3px] border-dotted border-current" />}
            {theme === "seventies" && current && (
              <span aria-hidden className="flex w-6 flex-col">
                <span className="h-0.5 bg-stripe-1" />
                <span className="h-0.5 bg-stripe-2" />
                <span className="h-0.5 bg-stripe-3" />
              </span>
            )}
            {theme === "meter" && current && <span aria-hidden className="size-[7px] rounded-full bg-current" />}
          </Link>
        );
      })}
    </nav>
  );
}
