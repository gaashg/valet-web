// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Metadata } from "next";

import { GuestPage } from "@/components/guest-page";
import { he } from "@/strings/he";

// The guest page (design 7.10, 12.5.5). The link's token is after "#", so the
// server never sees it: the page is the same static shell for every link.
export const metadata: Metadata = {
  title: he.appName,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return <GuestPage />;
}
