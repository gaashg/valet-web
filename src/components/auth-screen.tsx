// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import Image from "next/image";

import { AboutLink } from "@/components/about-link";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

/** The frame of the screens before the app: welcome, login, signup and waiting. They link
 * to /about, which has no other way in before login (AGPL section 5(d)). */
export function AuthScreen({
  title,
  step,
  children,
  className,
  aboutLink = true,
}: {
  title: string;
  step?: string;
  children: React.ReactNode;
  className?: string;
  aboutLink?: boolean;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center gap-3">
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={48}
          height={48}
          className="rounded-small border-ink"
          priority
        />
        <span className="text-[25px] font-semibold">{he.appName}</span>
      </div>
      <section
        aria-labelledby="screen-title"
        className={cn("flex flex-col gap-5 rounded-card border-ink bg-surface p-5 shadow-hard-lg", className)}
      >
        <div className="flex flex-col gap-1">
          {step && <p className="text-[13px] font-semibold text-muted-foreground">{step}</p>}
          <h1 id="screen-title" className="text-[28px] leading-tight font-bold">
            {title}
          </h1>
        </div>
        {children}
      </section>
      {aboutLink && <AboutLink />}
    </main>
  );
}
