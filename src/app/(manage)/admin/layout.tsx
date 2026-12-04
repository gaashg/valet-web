import { ManageShell } from "@/components/manage-shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <ManageShell area="building">{children}</ManageShell>;
}
