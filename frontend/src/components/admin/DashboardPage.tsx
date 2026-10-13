import { useEffect, useMemo, useState } from "react";
import { InlineNotification } from "@carbon/react";
import { ArrowRight } from "@carbon/icons-react";
import { getDashboard, type DashboardReport } from "../../api/dashboard";
import { hierarchyMatcher, percent, summarize } from "./dashboardData";
import "./DashboardPage.css";
const empty: DashboardReport = { units: [], metrics: [] };
const number = (value: number) => value.toLocaleString("en-UG");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
function IndicatorCard({ label, value, definition, index }: { label: string; value: string; definition: string; index: number }) {
  const [dismissed, setDismissed] = useState(false);
  const definitionID = `performance-definition-${index}`;
  return <article className={`performance-stat${dismissed ? " tooltip-dismissed" : ""}`} tabIndex={0} aria-describedby={definitionID}
    onMouseEnter={() => setDismissed(false)} onFocus={() => setDismissed(false)} onKeyDown={event => { if (event.key === "Escape") setDismissed(true); }}>
    <strong>{value}</strong><h2>{label}</h2>
    <span className="performance-definition-hint" aria-hidden="true">ⓘ Definition</span>
    <div className="performance-definition" id={definitionID} role="tooltip"><strong>{label}</strong><p>{definition}</p></div>
  </article>;
}
export function DashboardPage({ accountName, onNavigate, canAdminister = false }: { canAdminister?: boolean; accountName: string; onNavigate: (section: string) => void }) {
  const [data, setData] = useState(empty), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [revision, setRevision] = useState(0), [start, setStart] = useState(`${today().slice(0,4)}-01-01`), [end, setEnd] = useState(today());
  const [region, setRegion] = useState(""), [district, setDistrict] = useState(""), [facility, setFacility] = useState("");
  const [population, setPopulation] = useState(""), [target, setTarget] = useState("");
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    getDashboard(start,end,controller.signal).then(setData).catch((cause: Error) => { if (!controller.signal.aborted) { setData(empty); setError(cause.message); } }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [start,end,revision]);
  const inScope = useMemo(() => hierarchyMatcher(data.units), [data.units]);
  const scope = facility || district || region;
  const scoped = useMemo(() => data.metrics.filter(row => !scope || inScope(row.unit_id,Number(scope))), [data,scope,inScope]);
  const totals = summarize(scoped);
  const regions = data.units.filter(u => u.hierarchy_level === 2);
  const districts = data.units.filter(u => u.hierarchy_level === 3 && (!region || inScope(u.id,Number(region))));
  const facilities = data.units.filter(u => u.hierarchy_level === 6 && (!(district || region) || inScope(u.id,Number(district || region))));
  const implementing = facilities.filter(u => (!facility || u.id === Number(facility)) && scoped.some(row => row.enrolled > 0 && inScope(row.unit_id,u.id)));
  const scopeName = data.units.find(u => u.id === Number(scope))?.org_unit_name ?? "All assigned organisations";
  const monthly = new Map<string,number>(); scoped.forEach(row => row.trend.forEach(p => monthly.set(p.month,(monthly.get(p.month) ?? 0)+p.enrolled)));
  const points = [...monthly].sort(([a],[b]) => a.localeCompare(b));
  const facilityPoints = points.map(([month]) => ({ month, count: implementing.filter(u => scoped.some(row => inScope(row.unit_id,u.id) && row.trend.some(p => p.month===month && p.enrolled>0))).length }));
  const facilityMax = Math.max(1,...facilityPoints.map(p => p.count));
  const max = Math.max(1,...points.map(([,v]) => v),Number(target) || 0);
  const cards = [
    ["Ever enrolled members",number(totals.enrolled),"Distinct current member records enrolled on or before the period end."],
    ["Currently active members",number(totals.active),"Active, living members with an active package enrollment covering the period end. Uses current record statuses."],
    ["Retention",percent(totals.retained,totals.cohort),"Members covered immediately before period start who have active coverage at period end ÷ members covered immediately before period start × 100. Uses current enrollment records."],
    ["CBHI coverage",percent(totals.active,Number(population)),"Active covered members ÷ target population for the selected geography × 100. Enter the approved target population below."],
    ["Implementing facilities",number(implementing.length),"Facilities in the organisation hierarchy with enrolled members in a scheme at that facility or its descendant units."],
    ["Utilization rate",percent(totals.users,totals.active),"Distinct active members with services recorded in completed encounters during the period ÷ active members at period end × 100."],
    ["Claims ratio","—","Claims cost ÷ premiums collected in the same period × 100. Claim totals are not available in the current reporting data."],
  ];
  const changeScope = (update: () => void) => { update(); setPopulation(""); setTarget(""); };
  const breakdown = (district ? facilities : region ? districts : regions).filter(u => !facility || inScope(Number(facility),u.id));
  return <div className="dashboard-page performance-dashboard">
    <header className="dashboard-welcome"><div><p className="performance-eyebrow">CBHI · Monitoring & evaluation</p><h1>Performance dashboard</h1><p>Welcome back, {accountName} · {scopeName}</p></div></header>
    <section className="performance-filters" aria-label="Dashboard filters">
      <label>Region<select value={region} onChange={e => changeScope(() => { setRegion(e.target.value); setDistrict(""); setFacility(""); })}><option value="">All assigned regions</option>{regions.map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <label>District<select value={district} onChange={e => changeScope(() => { setDistrict(e.target.value); setFacility(""); })}><option value="">All assigned districts</option>{districts.map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <label>Facility<select value={facility} onChange={e => changeScope(() => setFacility(e.target.value))}><option value="">All assigned facilities</option>{facilities.map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <label>From<input type="date" value={start} max={end} onChange={e => setStart(e.target.value)} /></label>
      <label>To<input type="date" value={end} min={start} max={today()} onChange={e => setEnd(e.target.value)} /></label>
      <button onClick={() => changeScope(() => { setRegion(""); setDistrict(""); setFacility(""); })}>Reset geography</button>
    </section>
    {error && <div className="performance-error"><InlineNotification kind="error" lowContrast title="Could not load dashboard" subtitle={error} hideCloseButton /><button onClick={() => setRevision(v => v+1)}>Try again</button></div>}
    <section className="performance-stats" aria-label="Performance indicators" aria-busy={loading}>{cards.map(([label,value,definition],index) => <IndicatorCard key={label} label={label} value={loading || error ? "—" : value} definition={definition} index={index} />)}</section>
    <section className="performance-planning" aria-label="Reporting targets"><div><strong>Reporting targets</strong><p>Enter approved figures for {scopeName}. These inputs apply to this view only.</p></div><label>Target population<input type="number" min="1" step="1" placeholder="Not configured" value={population} onChange={e => setPopulation(e.target.value)} /></label><label>Enrollment target<input type="number" min="1" step="1" placeholder="Not configured" value={target} onChange={e => setTarget(e.target.value)} /></label></section>
    <section className="performance-charts">
      <article className="dashboard-card performance-enrollment"><header><div><h2>Enrollment trend</h2><p>Cumulative members · monthly period end</p></div><span className="performance-legend"><i />Actual {Number(target)>0 && <><i className="target" />Target</>}</span></header>
        {loading ? <p className="performance-empty" role="status">Loading enrollment…</p> : points.length ? <><svg viewBox="0 0 640 230" role="img" aria-label={`Cumulative enrollment: ${points.map(([m,v]) => `${m}: ${v}`).join(", ")}`}>
          {[0,.25,.5,.75,1].map(f => <g key={f}><line x1="55" x2="620" y1={185-f*150} y2={185-f*150} stroke="#e8edf3" /><text x="45" y={189-f*150} textAnchor="end">{number(Math.round(max*f))}</text></g>)}
          {Number(target)>0 && <line x1="55" x2="620" y1={185-Number(target)/max*150} y2={185-Number(target)/max*150} stroke="#e69624" strokeWidth="2" strokeDasharray="6 4" />}
          <polyline fill="none" stroke="#175783" strokeWidth="3" points={points.map(([,v],i) => `${55+i/Math.max(1,points.length-1)*565},${185-v/max*150}`).join(" ")} />
          {points.map(([m,v],i) => <g key={m}><circle cx={55+i/Math.max(1,points.length-1)*565} cy={185-v/max*150} r="4" fill="#175783"><title>{m}: {number(v)} members</title></circle><text x={55+i/Math.max(1,points.length-1)*565} y="210" textAnchor="middle">{m.slice(5)}</text></g>)}
        </svg><p className="performance-chart-note">Month (MM) · {start} – {end}. {target ? "Target is the entered period-end enrollment goal." : "Enter an approved enrollment target to show the target line."}</p></> : <p className="performance-empty">No enrollment records are available for this scope.</p>}
        <div className="performance-facilities"><h2>Implementing facilities</h2><p>{number(implementing.length)} of {number(facilities.filter(u => !facility || u.id===Number(facility)).length)} facilities in the selected hierarchy have enrolled members.</p><div>{implementing.slice(0,8).map(u => <button key={u.id} onClick={() => changeScope(() => setFacility(String(u.id)))}>{u.org_unit_name}<ArrowRight size={14} /></button>)}</div>{facilityPoints.length > 0 && <svg viewBox="0 0 640 170" role="img" aria-label={`Implementing facilities by month: ${facilityPoints.map(p => `${p.month}: ${p.count}`).join(", ")}`}>
          {[0,.5,1].map(f => <g key={f}><line x1="55" x2="620" y1={125-f*90} y2={125-f*90} stroke="#e8edf3" /><text x="45" y={129-f*90} textAnchor="end">{number(Math.round(facilityMax*f))}</text></g>)}
          <polyline fill="none" stroke="#175783" strokeWidth="2" points={facilityPoints.map((p,i) => `${55+i/Math.max(1,facilityPoints.length-1)*565},${125-p.count/facilityMax*90}`).join(" ")} />
          {facilityPoints.map((p,i) => <g key={p.month}><circle cx={55+i/Math.max(1,facilityPoints.length-1)*565} cy={125-p.count/facilityMax*90} r="3" fill="#175783" /><text x={55+i/Math.max(1,facilityPoints.length-1)*565} y="150" textAnchor="middle">{p.month.slice(5)}</text></g>)}
        </svg>}<small>Facilities counted from the first recorded enrollment. Current enrollment records determine historical attribution.</small></div>
      </article>
      <article className="dashboard-card performance-regions"><header><div><h2>{district ? "Facility enrollment" : region ? "District enrollment" : "Regional enrollment"}</h2><p>Organisation hierarchy · enrolled members</p></div></header><div className="performance-region-list">{breakdown.map(u => {
        const count = summarize(scoped.filter(row => inScope(row.unit_id,u.id))).enrolled;
        return <button key={u.id} onClick={() => changeScope(() => { if(u.hierarchy_level===2) { setRegion(String(u.id)); setDistrict(""); setFacility(""); } else if(u.hierarchy_level===3) { setDistrict(String(u.id)); setFacility(""); } else setFacility(String(u.id)); })}><span>{u.org_unit_name}</span><strong>{loading ? "—" : number(count)}</strong><i><b style={{width:`${totals.enrolled ? count/totals.enrolled*100 : 0}%`}} /></i></button>;
      })}{!data.units.length && !loading && <p className="performance-empty">No assigned organisation hierarchy is available.</p>}</div><footer>Coverage percentages require a target population for each geography.</footer></article>
    </section>
    <nav className="performance-actions" aria-label="Quick actions"><button onClick={() => onNavigate("Members")}>Register member</button><button onClick={() => onNavigate("Groups")}>Create group</button>{canAdminister && <><button onClick={() => onNavigate("Schemes")}>Create scheme</button><button onClick={() => onNavigate("Policies")}>Create package</button></>}</nav>
    <section className="performance-financials"><div><small>Premiums collected in period</small><strong>{loading || error ? "—" : `UGX ${number(totals.premiums)}`}</strong></div><div><small>Recorded covered service costs</small><strong>{loading || error ? "—" : `UGX ${number(totals.costs)}`}</strong></div><p>Covered service costs are from completed encounters. Claims ratio requires claim records.</p><button onClick={() => onNavigate("Members")}>View members<ArrowRight size={16} /></button></section>
  </div>;
}
