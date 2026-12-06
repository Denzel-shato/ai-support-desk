import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { connection } from "next/server";
import { dashboardIsReadOnly } from "@/lib/auth/dashboard-mode";

async function DemoNotice() {
  await connection();
  if (!dashboardIsReadOnly()) return null;
  return (
    <aside className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground" aria-label="Demo restrictions">
      <strong>Read-only public demo.</strong> Explore fictional tickets and the knowledge base. Changes, approvals and outbound emails are disabled. Do not enter personal or customer information.
    </aside>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <Suspense fallback={null}><DemoNotice /></Suspense>
      {children}
    </AppShell>
  );
}
