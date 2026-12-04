// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import Link from "next/link";

import { he } from "@/strings/he";

/** The way to /about from screens without the profile menu: before login and the guest page. */
export function AboutLink() {
  return (
    <Link
      href="/about"
      className="flex min-h-12 items-center justify-center text-[13px] font-semibold text-muted-foreground underline underline-offset-4"
    >
      {he.about.link}
    </Link>
  );
}
