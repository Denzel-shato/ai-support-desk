import { AppShell } from "@/components/layout/app-shell";
import { connection } from "next/server";
import { dashboardIsReadOnly } from "@/lib/auth/dashboard-mode";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return <AppShell>{dashboardIsReadOnly() && <aside className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground" aria-label="Demo restrictions"><strong>Read-only public demo.</strong> Explore fictional tickets and the knowledge base. Changes, approvals and outbound emails are disabled. Do not enter personal or customer information.</aside>}{children}</AppShell>;
}
