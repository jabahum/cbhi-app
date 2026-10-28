import { useEffect, useMemo, useState } from "react";
import { getMembershipReport, type MembershipRow } from "../../api/dashboard";
import type { OrganisationUnit } from "../../api/users";
import { hierarchyMatcher } from "./dashboardData";

const columns: [keyof MembershipRow, string][] = [
  ["member_number", "Member number"], ["member_name", "Member name"], ["status", "Status"],
  ["enrollment_date", "Enrollment date"], ["sex", "Sex"], ["age", "Age"], ["group_name", "Group"],
  ["household_id", "Household ID"], ["scheme", "Scheme"], ["facility_name", "Health facility name"],
  ["facility_category", "Health facility category"], ["facility_type", "Health facility type"], ["bureau", "Affiliated bureau"],
];
export function MembershipReport({ units }: { units: OrganisationUnit[] }) {
  const [rows, setRows] = useState<MembershipRow[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [revision, setRevision] = useState(0), [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const match = useMemo(() => hierarchyMatcher(units), [units]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(""); setRows([]);
    getMembershipReport(controller.signal).then(data => { if (!controller.signal.aborted) setRows(data); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);
  const update = (key: string, value: string) => { setFilters(previous => ({ ...previous, [key]: value, ...(key === "region" ? { district: "" } : {}) })); setPage(1); };
  const geography = (row: MembershipRow, level: number) => units.find(unit => unit.hierarchy_level === level && match(row.unit_id, unit.id))?.org_unit_name ?? "";
  const filtered = rows.filter(row => Object.entries(filters).every(([key, value]) => {
    if (!value) return true;
    if (key === "region" || key === "district") return match(row.unit_id, Number(value));
    if (key === "month") return row.enrollment_date?.slice(0, 7) === value;
    if (key === "date") return row.enrollment_date === value;
    return String(row[key as keyof MembershipRow] ?? "") === value;
  }));
  const options = (key: keyof MembershipRow) => [...new Set(rows.map(row => row[key]).filter((value): value is string | number => value !== null && value !== ""))].sort((a, b) => key === "age" ? Number(a) - Number(b) : String(a).localeCompare(String(b)));
  const dropdown = (key: string, label: string, values: (string | number)[]) => <label key={key}>{label}<select value={filters[key] ?? ""} onChange={event => update(key, event.target.value)}><option value="">All</option>{values.map(value => <option key={value} value={value}>{value}</option>)}</select></label>;
  const exportCSV = () => {
    const escape = (value: unknown) => `"${String(value ?? "").replace(/^[=+@\-]/, "'$&").replaceAll('"', '""')}"`;
    const records = [ [...columns.map(([, label]) => label), "Region", "District"], ...filtered.map(row => [...columns.map(([key]) => row[key]), geography(row, 2), geography(row, 3)]) ];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + records.map(record => record.map(escape).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a"); link.href = url; link.download = "cbhi-membership.csv"; link.click(); URL.revokeObjectURL(url);
  };
  return <section className="membership-report" aria-label="Membership report">
    <div className="membership-heading"><div><h2>Membership report</h2><p>One row per member enrollment. Status and numeric age are current as of today.</p></div><button className="overview-export" disabled={loading || !!error || !filtered.length} onClick={exportCSV}>Export CSV</button></div>
    <div className="performance-filters membership-filters">
      {dropdown("status", "Status", ["Active", "Inactive", "Expired", "Deceased", "Pending approval"])}
      <label>Enrollment month<input type="month" value={filters.month ?? ""} onChange={e => update("month", e.target.value)} /></label>
      <label>Enrollment date<input type="date" value={filters.date ?? ""} onChange={e => update("date", e.target.value)} /></label>
      {dropdown("sex", "Sex", options("sex"))}{dropdown("age", "Age (years)", options("age"))}
      {dropdown("group_name", "Group", options("group_name"))}{dropdown("household_id", "Household ID", options("household_id"))}
      {dropdown("scheme", "Scheme", options("scheme"))}{dropdown("facility_name", "Health facility name", options("facility_name"))}
      {dropdown("facility_category", "Health facility category", [...new Set(["PNFP", "PFP", "Government", ...options("facility_category")])])}
      {dropdown("facility_type", "Health facility type", [...new Set(["II", "III", "IV", ...options("facility_type")])])}
      <label>Region<select value={filters.region ?? ""} onChange={e => update("region", e.target.value)}><option value="">All assigned regions</option>{units.filter(u => u.hierarchy_level === 2).map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <label>District<select value={filters.district ?? ""} onChange={e => update("district", e.target.value)}><option value="">All assigned districts</option>{units.filter(u => u.hierarchy_level === 3 && (!filters.region || match(u.id, Number(filters.region)))).map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      {dropdown("bureau", "Affiliated bureau", [...new Set(["UCMB", "UMMB", ...options("bureau")])])}
      <button className="overview-reset" onClick={() => { setFilters({}); setPage(1); }}>Reset filters</button>
    </div>
    <p className="overview-detail-note">Household ID is the scheme and principal enrollment reference. Missing fields display “Not recorded”. Facility category, type and bureau require recorded facility metadata. Enrollment filters apply only to enrolled members.</p>
    {loading ? <p role="status">Loading membership report…</p> : error ? <div role="alert"><p>{error}</p><button onClick={() => setRevision(value => value + 1)}>Try again</button></div> : <>
      <p role="status">{filtered.length.toLocaleString()} enrollment / registration rows · {new Set(filtered.map(row => row.member_id)).size.toLocaleString()} members</p>
      <div className="membership-table-scroll"><table className="membership-table"><caption>Membership report results</caption><thead><tr>{columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}<th scope="col">Region</th><th scope="col">District</th></tr></thead><tbody>
        {filtered.slice((page - 1) * 25, page * 25).map((row, index) => <tr key={`${row.member_id}-${index}`}>{columns.map(([key]) => <td key={key}>{row[key] === null || row[key] === "" ? "Not recorded" : key === "enrollment_date" ? new Date(`${row.enrollment_date}T12:00:00`).toLocaleDateString("en-UG", { year: "numeric", month: "short", day: "numeric" }) : row[key]}</td>)}<td>{geography(row, 2) || "Not recorded"}</td><td>{geography(row, 3) || "Not recorded"}</td></tr>)}
        {!filtered.length && <tr><td colSpan={columns.length + 2}>No members match these filters.</td></tr>}
      </tbody></table></div>
      <div className="membership-pagination"><button disabled={page === 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(filtered.length / 25))}</span><button disabled={page * 25 >= filtered.length} onClick={() => setPage(value => value + 1)}>Next</button><button onClick={() => { setRevision(value => value + 1); setPage(1); }}>Refresh</button></div>
    </>}
  </section>;
}
