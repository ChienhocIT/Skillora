import { AppShell } from "@/components/app-shell";
import { RoleGuard } from "@/components/role-guard";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <RoleGuard roles={["ADMIN"]}>{children}</RoleGuard>
    </AppShell>
  );
}
