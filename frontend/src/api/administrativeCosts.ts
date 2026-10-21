import { getJSON } from "./client";

export type AdministrativeCost = {
  id: number;
  organisation_unit_id: number;
  organisation_name: string;
  month: string;
  amount: number;
  updated_at: string;
};
export function listAdministrativeCosts() {
  return getJSON<AdministrativeCost[]>("/api/v1/administrative-costs");
}
export function saveAdministrativeCost(month: string, amount: number) {
  return getJSON<AdministrativeCost>("/api/v1/administrative-costs", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ month, amount }),
  });
}
