// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ExternalLinkIcon, ScaleIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";

import { AuthScreen } from "@/components/auth-screen";
import { Button } from "@/components/ui/button";
import {
  API_CREDIT,
  COPYRIGHT,
  type Credit,
  LICENSE_ID,
  LICENSE_URL,
  serverSourceUrl,
  WEB_CREDIT,
  WEB_SOURCE_URL,
} from "@/lib/about";
import { api, run } from "@/lib/api/client";
import { useLoad } from "@/lib/use-load";
import { he } from "@/strings/he";

const loadAbout = () => run(api.GET("/api/about"));

// Public: before login, for guests and from the profile menu. Everything but the
// server's source link is known here, so the page works when the server doesn't.
export default function AboutPage() {
  const { state } = useLoad(loadAbout, { refresh: "off" });
  const serverSource = serverSourceUrl(state.status === "ready" ? { ok: true, data: state.data } : null);

  return (
    <AuthScreen title={he.about.title} aboutLink={false}>
      <p className="text-[15px]">{he.about.intro}</p>
      <div className="flex flex-col gap-2 text-[15px]">
        <p>
          <span className="font-semibold">{he.about.licenseLabel} </span>
          <bdi dir="ltr">GNU Affero General Public License ({LICENSE_ID})</bdi>
        </p>
        <p>{he.about.licenseTerms}</p>
        <p>{he.about.freedom}</p>
        <p className="font-semibold">{he.about.noWarranty}</p>
        <p dir="ltr" className="text-start text-[13px] text-muted-foreground">
          {COPYRIGHT}
        </p>
      </div>
      <Button asChild variant="surface">
        <a href={LICENSE_URL} target="_blank" rel="noopener noreferrer">
          <ScaleIcon strokeWidth={2.6} aria-hidden />
          {he.about.readLicense}
        </a>
      </Button>
      {/* What is kept, who sees it and for how long (DR-16). */}
      <Button asChild variant="surface">
        <Link href="/privacy">
          <ShieldCheckIcon strokeWidth={2.6} aria-hidden />
          {he.privacy.link}
        </Link>
      </Button>

      <section className="flex flex-col gap-3">
        <h2 className="text-[17px] font-bold">{he.about.sourceTitle}</h2>
        <SourceLink href={WEB_SOURCE_URL} label={he.about.appSource} />
        <SourceLink href={serverSource} label={he.about.serverSource} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[17px] font-bold">{he.about.creditsTitle}</h2>
        <CreditBlock credit={WEB_CREDIT} />
        <CreditBlock credit={API_CREDIT} />
      </section>

      <Button asChild variant="link">
        <Link href="/">{he.common.back}</Link>
      </Button>
    </AuthScreen>
  );
}

function SourceLink({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="secondary">
      <a href={href} target="_blank" rel="noopener noreferrer">
        <ExternalLinkIcon strokeWidth={2.6} aria-hidden />
        {label}
      </a>
    </Button>
  );
}

function CreditBlock({ credit }: { credit: Credit }) {
  return (
    <p dir="ltr" className="rounded-small border-ink bg-chip p-3 text-start text-[13px] break-words">
      {credit.attribution}
      <br />
      Original repository:{" "}
      <a href={credit.repository} target="_blank" rel="noopener noreferrer" className="underline">
        {credit.repository}
      </a>
    </p>
  );
}
