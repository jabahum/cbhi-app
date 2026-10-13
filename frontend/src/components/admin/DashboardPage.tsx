import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { InlineNotification } from "@carbon/react";
import { ArrowRight, UserMultiple, UserFollow, Renew, Umbrella, Hospital, ChartLine, Document, Download, Information, Time, Money } from "@carbon/icons-react";
import { getDashboard, type DashboardReport } from "../../api/dashboard";
import { hierarchyMatcher, percent, summarize } from "./dashboardData";
import "./DashboardPage.css";
const empty: DashboardReport = { units: [], metrics: [] };
const number = (value: number) => value.toLocaleString("en-UG");
const dateString = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const today = () => dateString(new Date());
const icons = [UserMultiple, UserFollow, UserMultiple, Renew, Umbrella, Hospital, ChartLine, Document];
function IndicatorCard({ label, value, definition, note, index }: { label: string; value: string; definition: string; note: string; index: number }) {
  const [dismissed, setDismissed] = useState(false);
  const Icon = icons[index];
  const definitionID = `performance-definition-${index}`;
  return <article className={`performance-stat tone-${index}${dismissed ? " tooltip-dismissed" : ""}`} tabIndex={0} aria-describedby={definitionID}
    onMouseEnter={() => setDismissed(false)} onFocus={() => setDismissed(false)} onKeyDown={event => { if (event.key === "Escape") setDismissed(true); }}>
    <span className="performance-stat-icon" aria-hidden="true"><Icon size={23} /></span>
    <h2>{label} <Information size={12} aria-hidden="true" /></h2><strong>{value}</strong><p className="performance-stat-note">{note}</p>
    <div className="performance-definition" id={definitionID} role="tooltip"><strong>{label}</strong><p>{definition}</p></div>
  </article>;
}
function Panel({ title, children, className = "", action }: { title: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return <article className={`dashboard-card overview-panel ${className}`}><header><h2>{title}</h2>{action}</header>{children}</article>;
}
function EmptyReport({ children }: { children: ReactNode }) { return <div className="overview-unavailable"><Information size={22} /><p>{children}</p></div>; }
export function DashboardPage({ accountName, onNavigate, canAdminister = false, toolbarTarget }: { toolbarTarget?: HTMLElement | null; canAdminister?: boolean; accountName: string; onNavigate: (section: string) => void }) {
  const [data, setData] = useState(empty), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [revision, setRevision] = useState(0), [start, setStart] = useState(`${today().slice(0,4)}-01-01`), [end, setEnd] = useState(today());
  const [period, setPeriod] = useState("This Year");
  const [region, setRegion] = useState(""), [district, setDistrict] = useState(""), [facility, setFacility] = useState("");
  const [population, setPopulation] = useState(""), [target, setTarget] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    getDashboard(start,end,controller.signal).then(report => { if (!controller.signal.aborted) { setData(report); setUpdated(new Date()); } }).catch((cause: Error) => { if (!controller.signal.aborted) { setData(empty); setError(cause.message); } }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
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
  const max = Math.max(1,...points.map(([,v]) => v),Number(target) || 0);
  const available = !loading && !error;
  const display = (value: number) => available ? number(value) : "—";
  const rate = (value: number, denominator: number) => available ? percent(value,denominator) : "—";
  const neverEnrolled = Math.max(0,totals.registered-totals.enrolled);
  const withoutCoverage = Math.max(0,totals.enrolled-totals.active);
  const cards = [
    ["Registered members",number(totals.registered),"Distinct current member records registered by the period end within your assigned organisation scope, including members who have not enrolled.","Members in selected scope"],
    ["Ever enrolled members",number(totals.enrolled),"Distinct current member records enrolled on or before the period end.",`${percent(totals.enrolled,totals.registered)} of registered members`],
    ["Currently enrolled members",number(totals.active),"Active, living members with an active package enrollment covering the period end. Uses current record statuses.",`${percent(totals.active,totals.registered)} of registered members`],
    ["Retention rate",percent(totals.active,totals.enrolled),"Currently enrolled members ÷ ever enrolled members × 100, using the selected reporting period end and organisation scope.","Currently enrolled / ever enrolled"],
    ["CBHI coverage",percent(totals.active,Number(population)),"Active covered members ÷ target population for the selected geography × 100.","Enrolled vs target population"],
    ["Implementing facilities",number(implementing.length),"Facilities in the organisation hierarchy with enrolled members at that facility or its descendants.","Of assigned facilities"],
    ["Utilization rate",percent(totals.users,totals.active),"Distinct active members with services recorded in completed encounters during the period ÷ active members at period end × 100.","Active members accessing services"],
    ["Claims ratio","—","Claims cost ÷ premiums collected in the same period × 100. Claim totals are not available in the current reporting data.","Claims value / premiums earned"],
  ];
  const changeScope = (update: () => void) => { update(); setPopulation(""); setTarget(""); };
  const breakdown = (district ? facilities : region ? districts : regions).filter(u => !facility || inScope(Number(facility),u.id));
  const setPreset = (label: string) => {
    setPeriod(label); if (label === "Custom") return;
    const now = new Date(); let from = new Date(now.getFullYear(),0,1), to = now;
    if (label === "This Month") from = new Date(now.getFullYear(),now.getMonth(),1);
    if (label === "Last Month") { from = new Date(now.getFullYear(),now.getMonth()-1,1); to = new Date(now.getFullYear(),now.getMonth(),0); }
    if (label === "This Quarter") from = new Date(now.getFullYear(),Math.floor(now.getMonth()/3)*3,1);
    setStart(dateString(from)); setEnd(dateString(to));
  };
  const exportReport = () => {
    const rows = [["Indicator","Value","Scope","Period start","Period end"],...cards.map(([label,value]) => [label,value,scopeName,start,end])];
    const csv = rows.map(row => row.map(value => `"${value.replaceAll('"','""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
    const link = document.createElement("a"); link.href = url; link.download = `cbhi-overview-${end}.csv`; link.click(); URL.revokeObjectURL(url);
  };
  const activeShare = totals.registered ? Math.min(100,totals.active/totals.registered*100) : 0;
  const everShare = totals.registered ? Math.min(100,totals.enrolled/totals.registered*100) : 0;
  const toolbar = (<header className="overview-toolbar"><div><h1>Overview</h1><p>{scopeName}</p></div><div className="overview-toolbar-actions"><label>From<input type="date" value={start} max={end} onChange={e => { setStart(e.target.value); setPeriod("Custom"); }} /></label><span className="date-separator">–</span><label>To<input type="date" value={end} min={start} max={today()} onChange={e => { setEnd(e.target.value); setPeriod("Custom"); }} /></label><span className="overview-updated"><i />{loading ? "Updating…" : error ? "Update failed" : updated ? `Updated ${updated.toLocaleTimeString("en-UG",{hour:"2-digit",minute:"2-digit"})}` : "Not loaded"}</span><button className="overview-refresh" aria-label="Refresh dashboard" onClick={() => setRevision(v => v+1)} disabled={loading}><Renew size={17} /></button><button className="overview-export" onClick={exportReport} disabled={!available}><Download size={16} />Export</button></div></header>);
  return <div className="dashboard-page performance-dashboard" aria-label={`CBHI overview for ${accountName}`}>
    {toolbarTarget === undefined ? toolbar : toolbarTarget ? createPortal(toolbar,toolbarTarget) : null}
    <section className="performance-filters" aria-label="Dashboard filters">
      <label>Region<select value={region} onChange={e => changeScope(() => { setRegion(e.target.value); setDistrict(""); setFacility(""); })}><option value="">All assigned regions</option>{regions.map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <label>District<select value={district} onChange={e => changeScope(() => { setDistrict(e.target.value); setFacility(""); })}><option value="">All assigned districts</option>{districts.map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <label>Facility<select value={facility} onChange={e => changeScope(() => setFacility(e.target.value))}><option value="">All assigned facilities</option>{facilities.map(u => <option key={u.id} value={u.id}>{u.org_unit_name}</option>)}</select></label>
      <div className="overview-periods" aria-label="Reporting period">{["This Month","Last Month","This Quarter","This Year","Custom"].map(label => <button key={label} className={period===label ? "selected" : ""} aria-pressed={period===label} onClick={() => setPreset(label)}>{label}</button>)}</div>
      {scope && <button className="overview-reset" onClick={() => changeScope(() => { setRegion(""); setDistrict(""); setFacility(""); })}>Reset geography</button>}
    </section>
    {error && <div className="performance-error"><InlineNotification kind="error" lowContrast title="Could not load dashboard" subtitle={error} hideCloseButton /><button onClick={() => setRevision(v => v+1)}>Try again</button></div>}
    <section className="performance-stats" aria-label="Performance indicators" aria-busy={loading}>{cards.map(([label,value,definition,note],index) => <IndicatorCard key={label} label={label} value={available ? value : "—"} definition={definition} note={available ? note : "Awaiting dashboard data"} index={index} />)}</section>
    <section className="overview-primary">
      <Panel title="Membership cascade" className="performance-cascade"><ol>{[["Registered",totals.registered],["Ever enrolled",totals.enrolled],["Currently enrolled",totals.active]].map(([label,value],index) => <li key={label} className={`cascade-step cascade-${index}`}><span>{label}</span><strong>{display(Number(value))}</strong><div className="cascade-progress"><i><b style={{width:`${available && totals.registered ? Math.min(100,Number(value)/totals.registered*100) : 0}%`}} /></i><small>{rate(Number(value),totals.registered)}</small></div></li>)}</ol><div className="cascade-notes"><div><UserMultiple size={24} /><p><strong>{display(neverEnrolled)} members</strong><span>Registered but never enrolled</span></p></div><div><Time size={24} /><p><strong>{display(withoutCoverage)} members</strong><span>Without current coverage</span></p></div></div></Panel>
      <Panel title="Enrollment trend" className="performance-enrollment"><div className="performance-legend"><i />Cumulative members{Number(target)>0 && <><i className="target" />Target</>}</div>{loading ? <p className="performance-empty" role="status">Loading enrollment…</p> : points.length ? <svg viewBox="0 0 420 220" role="img" aria-label={`Cumulative enrollment: ${points.map(([m,v]) => `${m}: ${v}`).join(", ")}`}>
        {[0,.25,.5,.75,1].map(f => <g key={f}><line x1="35" x2="400" y1={175-f*140} y2={175-f*140} stroke="#e8edf3" /><text x="27" y={179-f*140} textAnchor="end">{number(Math.round(max*f))}</text></g>)}
        {Number(target)>0 && <line x1="35" x2="400" y1={175-Number(target)/max*140} y2={175-Number(target)/max*140} stroke="#e69624" strokeWidth="2" strokeDasharray="6 4" />}
        <polyline fill="none" stroke="#0869ad" strokeWidth="2.5" points={points.map(([,v],i) => `${35+i/Math.max(1,points.length-1)*365},${175-v/max*140}`).join(" ")} />
        {points.map(([m,v],i) => <g key={m}><circle cx={35+i/Math.max(1,points.length-1)*365} cy={175-v/max*140} r="4" fill="#0869ad"><title>{m}: {number(v)} members</title></circle><text x={35+i/Math.max(1,points.length-1)*365} y="199" textAnchor="middle">{new Date(`${m}-01T12:00:00`).toLocaleDateString("en-UG",{month:"short"})}</text></g>)}
      </svg> : <p className="performance-empty">No enrollment records for this scope.</p>}</Panel>
      <Panel title={district ? "Facility enrollment" : region ? "District enrollment" : "Regional enrollment"} className="performance-regions"><div className="region-table-heading"><span>{district ? "Facility" : region ? "District" : "Region"}</span><span>Enrolled members</span><span>% of total</span></div><div className="performance-region-list">{breakdown.map(u => { const count = summarize(scoped.filter(row => inScope(row.unit_id,u.id))).enrolled;
        return <button key={u.id} onClick={() => changeScope(() => { if(u.hierarchy_level===2) { setRegion(String(u.id)); setDistrict(""); setFacility(""); } else if(u.hierarchy_level===3) { setDistrict(String(u.id)); setFacility(""); } else setFacility(String(u.id)); })}><span>{u.org_unit_name}</span><strong>{display(count)}</strong><i><b style={{width:`${available && totals.enrolled ? count/totals.enrolled*100 : 0}%`}} /></i><small>{rate(count,totals.enrolled)}</small></button>;
      })}{!breakdown.length && <p className="performance-empty">{loading ? "Loading geography…" : "No geographic breakdown for this selection."}</p>}</div></Panel>
    </section>
    <section className="overview-secondary">
      <Panel title="Enrollment by package"><EmptyReport>Package breakdown is not available in the reporting data.</EmptyReport>{canAdminister && <button className="overview-text-action" onClick={() => onNavigate("Policies")}>View packages <ArrowRight size={14} /></button>}</Panel>
      <Panel title="Member demographics"><div className="overview-report-labels"><span>Age group</span><span>Sex</span><span>Population category</span></div><EmptyReport>Demographic breakdown is not available in the reporting data.</EmptyReport></Panel>
      <Panel title="Enrollment status"><div className="overview-status"><div className="overview-donut" role="img" aria-label={available ? `${totals.active} currently enrolled, ${withoutCoverage} without current coverage, ${neverEnrolled} never enrolled` : "Enrollment status unavailable"} style={{background: `radial-gradient(circle, white 0 48%, transparent 49%), conic-gradient(#28a957 0 ${available ? activeShare : 0}%, #ef7865 ${available ? activeShare : 0}% ${available ? everShare : 0}%, #ff9a25 ${available ? everShare : 0}% ${available && totals.registered ? 100 : 0}%, #e9eff5 0 100%)`}}><strong>{display(totals.registered)}</strong><span>Registered</span></div><ul>{[["Currently enrolled",totals.active,"#28a957"],["Without current coverage",withoutCoverage,"#ef7865"],["Never enrolled",neverEnrolled,"#ff9a25"]].map(([label,value,color]) => <li key={label}><i style={{background:String(color)}} /><span>{label}<small>{display(Number(value))} ({rate(Number(value),totals.registered)})</small></span></li>)}</ul></div></Panel>
      <Panel title="Reporting target achievement" className="performance-planning"><div className="overview-target-inputs"><label>Target population<input type="number" min="1" step="1" placeholder="Not configured" value={population} onChange={e => setPopulation(e.target.value)} /></label><label>Enrollment target<input type="number" min="1" step="1" placeholder="Not configured" value={target} onChange={e => setTarget(e.target.value)} /></label></div>{Number(target)>0 ? <div className="overview-target-progress"><strong>{rate(totals.active,Number(target))} achieved</strong><progress aria-label="Enrollment target achievement" value={available ? totals.active : 0} max={Number(target)} /></div> : <p className="overview-target-note"><Information size={16} />Set target population and enrollment targets to track progress. Targets apply to this view.</p>}</Panel>
    </section>
    <section className="overview-bottom">
      <Panel title="Utilization overview"><div className="overview-summary-values"><div><UserMultiple size={22} /><strong>{rate(totals.users,totals.active)}</strong><small>Utilization rate</small></div><div><Hospital size={22} /><strong>{display(totals.users)}</strong><small>Active members accessing services</small></div></div><div className="overview-detail-note">Completed encounters during the selected reporting period.</div><h3>Implementing facilities</h3><div className="overview-facility-list">{implementing.slice(0,5).map(u => <button key={u.id} onClick={() => changeScope(() => setFacility(String(u.id)))}>{u.org_unit_name}<ArrowRight size={13} /></button>)}{!implementing.length && <p>{loading ? "Loading facilities…" : "No implementing facilities in this scope."}</p>}</div></Panel>
      <Panel title="Claims summary"><div className="overview-summary-values"><div><Document size={22} /><strong>—</strong><small>Total claims</small></div><div><Renew size={22} /><strong>—</strong><small>Claims ratio</small></div></div><EmptyReport>Claims totals and trends are not available in the reporting data.</EmptyReport></Panel>
      <Panel title="Financial performance"><div className="overview-summary-values"><div><Money size={22} /><strong>{available ? `UGX ${number(totals.premiums)}` : "—"}</strong><small>Premiums collected</small></div><div><Hospital size={22} /><strong>{available ? `UGX ${number(totals.costs)}` : "—"}</strong><small>Covered service costs</small></div></div><div className="overview-detail-note">Payments and recorded covered service costs during the selected period.</div><EmptyReport>Monthly financial trends are not available in the reporting data.</EmptyReport></Panel>
    </section>
    <nav className="performance-actions" aria-label="Quick actions"><button onClick={() => onNavigate("Members")}>Register member</button><button onClick={() => onNavigate("Groups")}>Create group</button>{canAdminister && <><button onClick={() => onNavigate("Schemes")}>Create scheme</button><button onClick={() => onNavigate("Policies")}>Create package</button></>}</nav>
  </div>;
}
