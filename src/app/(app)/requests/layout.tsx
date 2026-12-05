// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Metadata } from "next";

import { he } from "@/strings/he";

// The screen's name in the browser tab and for screen readers (CR-24). A plain
// string here would drop the root's template for the screens under it (a new
// request, one request), so this layout passes the template on. Its own screen's
// name gets the root's template.
export const metadata: Metadata = {
  title: { default: he.requests.title, template: he.titleTemplate },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
