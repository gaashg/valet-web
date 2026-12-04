// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { ManageShell } from "@/components/manage-shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <ManageShell area="building">{children}</ManageShell>;
}
