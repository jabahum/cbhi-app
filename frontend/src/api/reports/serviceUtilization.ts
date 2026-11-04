import { getJSON } from "../client";
export type ServiceUtilizationRow = {
  id: number; member_number: string; sex: string; age: number | null;
  scheme: string; group_name: string; unit_id: number; facility_name: string;
  date: string; treatment_cost: number; diagnosis: string | null;
  service_type: string; service_category: string; referral: "Yes" | "No" | null;
};
export function getServiceUtilizationReport(start: string, end: string, signal?: AbortSignal) {
  return getJSON<ServiceUtilizationRow[]>(`/api/v1/dashboard/service-utilization?${new URLSearchParams({ start, end })}`, { signal });
}
