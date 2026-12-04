import { ManageShell } from "@/components/manage-shell";

export default function SystemLayout({ children }: { children: React.ReactNode }) {
  return <ManageShell area="system">{children}</ManageShell>;
}
