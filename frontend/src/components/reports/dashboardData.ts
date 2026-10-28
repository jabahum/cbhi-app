import type { OrganisationUnit } from "../../api/users";
import type { DashboardMetric, DemographicBucket } from "../../api/reports/dashboard";
export function belongsTo(id: number, ancestor: number, units: OrganisationUnit[]): boolean {
  return hierarchyMatcher(units)(id, ancestor);
}
export function hierarchyMatcher(units: OrganisationUnit[]) {
  const byID = new Map(units.map((unit) => [unit.id, unit]));
  return (id: number, ancestor: number): boolean => {
  const seen = new Set<number>();
  let current: number | null = id;
  while (current !== null && !seen.has(current)) {
    if (current === ancestor) return true;
    seen.add(current); current = byID.get(current)?.parent_id ?? null;
  }
  return false;
  };
}
export function summarize(metrics: DashboardMetric[]) {
  return metrics.reduce((sum, row) => ({ registered: sum.registered + row.registered, enrolled: sum.enrolled + row.enrolled, active: sum.active + row.active, users: sum.users + row.service_users, premiums: sum.premiums + row.premiums, costs: sum.costs + row.service_costs, cohort: sum.cohort + row.cohort, retained: sum.retained + row.retained }), { registered: 0, enrolled: 0, active: 0, users: 0, premiums: 0, costs: 0, cohort: 0, retained: 0 });
}
export function percent(numerator: number, denominator: number) {
  return denominator > 0 ? `${(numerator / denominator * 100).toLocaleString("en-UG", { maximumFractionDigits: 1 })}%` : "—";
}

export function summarizeDemographics(metrics: DashboardMetric[], dimension: DemographicBucket["dimension"]) {
  const counts = new Map<string, number>();
  for (const row of metrics) for (const bucket of row.demographics ?? []) {
    if (bucket.dimension === dimension) counts.set(bucket.label, (counts.get(bucket.label) ?? 0) + bucket.count);
  }
  const ageOrder = ["0–4", "5–9", "10–14", "15–19", "20–24", "25–29", "30–34", "35–39", "40–44", "45–49", "50+", "Unknown"];
  return [...counts].sort(([a], [b]) => dimension === "age" ? ageOrder.indexOf(a) - ageOrder.indexOf(b) : a === "Unknown" ? 1 : b === "Unknown" ? -1 : a.localeCompare(b));
}
