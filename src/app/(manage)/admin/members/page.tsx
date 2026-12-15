// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { PhoneIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { EmailLinkSheet } from "@/components/admin/email-link-sheet";
import { InviteSheet } from "@/components/admin/invite-sheet";
import { ChipRadioGroup } from "@/components/choice-chip";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { EmptyState } from "@/components/empty-state";
import { useFreshCode } from "@/components/fresh-code";
import { ScreenTitle, useManage } from "@/components/manage-shell";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { compareLabels } from "@/lib/admin";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { contactLinks } from "@/lib/bookings";
import { useLink } from "@/lib/use-link";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Member = Schemas["MemberOut"];
type Action = Schemas["MemberAction"];

const loadPage = async () => {
  const [members, spots, settings] = await Promise.all([
    run(api.GET("/api/admin/members")),
    run(api.GET("/api/admin/spots")),
    run(api.GET("/api/admin/settings")),
  ]);
  if (!members.ok) return members;
  if (!spots.ok) return spots;
  if (!settings.ok) return settings;
  const maxInviteSpots = settings.data.values.max_spots_per_invite;
  return { ok: true as const, data: { members: members.data, spots: spots.data, maxInviteSpots } };
};

/**
 * What the committee can do from each status (the server checks again). Another
 * admin is changed only by the system admin (design 3.1), so none (CR-12).
 */
function actionsFor(member: Member): Action[] {
  if (member.role === "building_admin") return [];
  switch (member.status) {
    case "pending":
      return ["approve", "reject"];
    case "active":
      return ["make_admin", "suspend", "left"];
    case "suspended":
      return ["approve", "left"];
    default:
      return [];
  }
}

/** The dashboard's "invite a resident" link (`?invite=1`). */
const inviteFromSearch = (search: string) => (new URLSearchParams(search).has("invite") ? { invite: true } : null);

const CONFIRM: Partial<Record<Action, (name: string) => string>> = he.admin.members.confirm;

/**
 * Who can get a link to change their email (open issue 30): a resident still in the
 * building. Another admin's comes only from the system admin, as the server says.
 */
const canGetEmailLink = (member: Member) => member.role !== "building_admin" && member.status !== "left";

type Filter = "all" | Member["status"];
const FILTERS: readonly Filter[] = ["all", "pending", "active", "suspended", "left"];

// Design 7.2 and 12.6: residents, approvals and invites.
export default function MembersPage() {
  const { me, buildingName } = useManage();
  const { state, reload } = useLoad(loadPage);
  const [inviteLink, setInviteLink] = useLink(inviteFromSearch);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pending, setPending] = useState<{ member: Member; action: Action } | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkFor, setLinkFor] = useState<Member | null>(null);
  const [emailLink, setEmailLink] = useState<Schemas["EmailLinkOut"] | null>(null);
  // Removing a resident and making an admin need a code from the last 5 minutes (open
  // issue 21): the code's sheet opens over the confirmation.
  const { withFreshCode, sheet: freshCodeSheet } = useFreshCode();
  const [filter, setFilter] = useState<Filter>("all");

  const act = useCallback(
    async (member: Member, action: Action) => {
      setBusy(true);
      const result = await withFreshCode(() =>
        run(
          api.POST("/api/admin/members/{user_id}/{action}", { params: { path: { user_id: member.user_id, action } } }),
        ),
      );
      setBusy(false);
      // A confirmed action's failure stays in its sheet (CR-22).
      if (!result.ok) return messageFor(result.code);
      setPending(null);
      toast(he.admin.members.done[action]);
      reload();
    },
    [reload, withFreshCode],
  );
  async function makeEmailLink(member: Member) {
    setBusy(true);
    const result = await withFreshCode(() =>
      run(api.POST("/api/admin/email-link/{user_id}", { params: { path: { user_id: member.user_id } } })),
    );
    setBusy(false);
    if (!result.ok) return messageFor(result.code);
    setLinkFor(null);
    setEmailLink(result.data);
  }
  /** An action with no question: its failure is a toast. */
  const actNow = async (member: Member, action: Action) => {
    const failed = await act(member, action);
    if (failed) toast(failed, { tone: "error" });
  };

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;

  const { members, spots, maxInviteSpots } = state.data;
  const inviteSpots = spots
    .filter((spot) => spot.is_active)
    .sort((a, b) => compareLabels(a.number, b.number))
    .map((spot) => ({ number: spot.number, holders: spot.residents.map((resident) => resident.user_id) }));
  const nameOf = (member: Member) => member.full_name ?? he.admin.members.noName;
  // Design 12.1 screen 16 (web CR-33 row 6): filtered by status, with each one's count.
  const countOf = (value: Filter) =>
    value === "all" ? members.length : members.filter((member) => member.status === value).length;
  const shown = filter === "all" ? members : members.filter((member) => member.status === filter);

  return (
    <>
      <ScreenTitle
        action={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlusIcon strokeWidth={2.6} aria-hidden />
            {he.admin.members.invite}
          </Button>
        }
      >
        {he.admin.members.title}
      </ScreenTitle>

      {members.length > 0 && (
        <ChipRadioGroup<Filter>
          label={he.admin.members.filter}
          hideLabel
          options={FILTERS.map((value) => ({ value, label: he.admin.members.filterOption(value, countOf(value)) }))}
          value={filter}
          onChange={setFilter}
        />
      )}

      {members.length === 0 ? (
        <EmptyState Icon={UsersIcon} body={he.admin.members.empty} />
      ) : shown.length === 0 ? (
        <p className="text-[15px]">{he.admin.members.noneInFilter}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((member) => (
            <li
              key={member.user_id}
              className={cn(
                "flex flex-col gap-3 rounded-card border-ink p-4 shadow-hard-md",
                member.status === "pending" ? "bg-chip" : "bg-surface",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[17px] font-bold">{nameOf(member)}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {he.admin.members.status[member.status]}
                    {member.role === "building_admin" && <> · {he.admin.members.admin}</>}
                    {" · "}
                    {member.spots.length > 0
                      ? [...member.spots].sort(compareLabels).map(he.spot).join(", ")
                      : he.admin.members.noSpots}
                  </p>
                </div>
                {member.phone && (
                  <a
                    href={contactLinks(member.phone).tel}
                    aria-label={he.admin.members.call(nameOf(member))}
                    title={he.admin.members.call(nameOf(member))}
                    className="flex size-12 shrink-0 items-center justify-center rounded-small border-ink bg-surface shadow-hard-sm active:translate-y-[3px] active:shadow-none"
                  >
                    <PhoneIcon className="size-5" strokeWidth={2.6} aria-hidden />
                  </a>
                )}
              </div>
              {member.phone && (
                <p className="text-[13px]">
                  <bdi dir="ltr">{member.phone}</bdi>
                </p>
              )}
              {member.blocked && <p className="text-[13px] font-bold text-danger">{he.admin.members.blocked}</p>}
              {member.user_id !== me.user_id && member.role === "building_admin" && (
                <p className="text-[13px] text-muted-foreground">{he.admin.members.adminNote}</p>
              )}
              {member.user_id !== me.user_id && (actionsFor(member).length > 0 || canGetEmailLink(member)) && (
                <div className="flex flex-wrap gap-2">
                  {actionsFor(member).map((action) => (
                    <Button
                      key={action}
                      variant={action === "approve" ? "free" : "surface"}
                      disabled={busy}
                      needsNetwork
                      onClick={() => (CONFIRM[action] ? setPending({ member, action }) : actNow(member, action))}
                    >
                      {he.admin.members.actions[action]}
                    </Button>
                  ))}
                  {canGetEmailLink(member) && (
                    <Button variant="surface" disabled={busy} needsNetwork onClick={() => setLinkFor(member)}>
                      {he.admin.members.emailLink.button}
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <InviteSheet
        open={inviteOpen || inviteLink !== null}
        onOpenChange={(open) => {
          setInviteOpen(open);
          if (!open) {
            setInviteLink(null);
            reload();
          }
        }}
        buildingName={buildingName ?? ""}
        buildingSpots={inviteSpots}
        maxSpots={maxInviteSpots}
      />
      <ConfirmSheet
        question={pending ? (CONFIRM[pending.action]?.(nameOf(pending.member)) ?? null) : null}
        busy={busy}
        onConfirm={() => pending && act(pending.member, pending.action)}
        onCancel={() => setPending(null)}
      />
      <ConfirmSheet
        question={linkFor ? he.admin.members.emailLink.question(nameOf(linkFor)) : null}
        confirmLabel={he.admin.members.emailLink.create}
        busy={busy}
        onConfirm={() => linkFor && makeEmailLink(linkFor)}
        onCancel={() => setLinkFor(null)}
      />
      <EmailLinkSheet link={emailLink} onClose={() => setEmailLink(null)} />
      {freshCodeSheet}
    </>
  );
}
