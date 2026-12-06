import "server-only";

/** Public-safe default; operator mode requires a separate private deployment. */
export function dashboardIsReadOnly(env: Record<string, string | undefined> = process.env): boolean {
  return env.DASHBOARD_MODE !== "operator";
}
