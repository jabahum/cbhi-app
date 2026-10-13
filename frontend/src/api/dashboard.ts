import { getJSON } from "./client";
import type { OrganisationUnit } from "./users";
export type DashboardMetric = { unit_id: number; registered: number; enrolled: number; active: number; service_users: number; premiums: number; service_costs: number; cohort: number; retained: number; trend: { month: string; enrolled: number }[] };
export type DashboardReport = { units: OrganisationUnit[]; metrics: DashboardMetric[] };
export function getDashboard(start: string, end: string, signal?: AbortSignal) {
  return getJSON<DashboardReport>(`/api/v1/dashboard?${new URLSearchParams({ start, end })}`, { signal });
}
