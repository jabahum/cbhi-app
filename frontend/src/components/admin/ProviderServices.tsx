import { RegistrationHeader, FormNavigation } from "../layout/Registration";
import { RegistrationForm } from "../layout/Registration";
import { ListPage, ListPageFooter, PageHeading, TableSearch } from "../layout/ListPage";
import { RegistrationModal } from "../layout/Registration";
import { FormActions, FormSection } from "../layout/Registration";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Checkbox, InlineNotification, Select, SelectItem, TextInput, TextArea } from "@carbon/react";
import { Add, ArrowRight, Close, Filter, Hospital, Information, Plan, View, Renew } from "@carbon/icons-react";
import { deleteRecord } from "../../api/delete";
import { getJSON } from "../../api/client";
import { listServices, type ServiceOption } from "../../api/resources";
import "./ProviderServices.css";

function currentDate() {
 const now = new Date();
 return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

type Provider = { id: number; organisation_unit_id: number; name: string; code: string };
type PricedService = { id: number; provider_name: string; service_name: string; service_code: string; service_cost: number; effective_from: string; effective_to: string | null; status: string };
export function ProviderServices({ searchQuery, onSearchChange }: { searchQuery: string; onSearchChange: (value: string) => void }) {
 const [providers, setProviders] = useState<Provider[]>([]);
 const [services, setServices] = useState<ServiceOption[]>([]);
 const [items, setItems] = useState<PricedService[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState("");
 const [formError, setFormError] = useState("");
 const [success, setSuccess] = useState("");
 const [activeSection, setActiveSection] = useState("priced-provider-section");
 const [open, setOpen] = useState(false);
 const [saving, setSaving] = useState(false);
 const [deleting, setDeleting] = useState(false);
 const [mode, setMode] = useState("existing");
 const [selectedID, setSelectedID] = useState<number | null>(null);
 const [statusFilter, setStatusFilter] = useState("all");
 const [page, setPage] = useState(1);
 const [provider, setProvider] = useState("");
 const load = useCallback(async () => {
  setLoading(true); setError("");
  try {
   const [p, s, rows] = await Promise.all([getJSON<Provider[]>("/api/v1/providers"), listServices(), getJSON<PricedService[]>("/api/v1/provider-services")]);
   setProviders(p); setServices(s); setItems(rows);
   setProvider((current) => p.some((item) => String(item.id) === current) ? current : p.length === 1 ? String(p[0].id) : "");
  } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load services."); }
  finally { setLoading(false); }
 }, []);
 useEffect(() => { void load(); }, [load]);
 async function deleteSelected() {
  if (!selectedID || deleting || !window.confirm("Delete this provider service? Its record will be retained in the database.")) return;
  setDeleting(true); setError("");
  try { await deleteRecord("provider-services", selectedID); setSelectedID(null); setSuccess("Provider service deleted."); await load(); }
  catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete service."); }
  finally { setDeleting(false); }
 }
 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); if (saving) return; setFormError(""); setSaving(true);
  const data = new FormData(event.currentTarget); const value = (key: string) => String(data.get(key) ?? "").trim();
  try {
   if (value("effective_to") && value("effective_to") < value("effective_from")) throw new Error("End date cannot precede start date.");
   await getJSON("/api/v1/provider-services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    provider_id: Number(provider), service_cost: Number(value("service_cost")), effective_from: value("effective_from"), effective_to: value("effective_to") || null, remarks: value("remarks") || null,
    ...(mode === "existing" ? { service_id: Number(value("service_id")) } : { service_code: value("service_code"), service_name: value("service_name"), service_type: value("service_type"), description: value("description") || null })
   }) });
   setOpen(false); setSuccess("Service and cost saved."); await load();
  } catch (cause) { setFormError(cause instanceof Error ? cause.message : "Could not save service."); }
  finally { setSaving(false); }
 }
 const query = searchQuery.toLowerCase();
 const visible = items.filter((item) => `${item.service_name} ${item.service_code} ${item.provider_name}`.toLowerCase().includes(query) && (statusFilter === "all" || item.status.toLowerCase() === statusFilter));
 const pageCount = Math.max(1, Math.ceil(visible.length / 25));
 const currentPage = Math.min(page, pageCount);
 const pageItems = visible.slice((currentPage - 1) * 25, currentPage * 25);
 const selected = visible.find((item) => item.id === selectedID);
 useEffect(() => { setPage(1); setSelectedID(null); }, [searchQuery, statusFilter]);
 const cost = (value: number) => value.toLocaleString("en-UG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
 return <ListPage>
  <PageHeading><div><h1>Services</h1><p>Manage services and costs under your organisation’s providers.</p></div><div className="users-heading-actions">
   <TableSearch id="provider-services-search" label="Search services" value={searchQuery} onChange={onSearchChange} />
   <div className="filter-control"><Filter size={16} /><Select id="provider-services-filter" labelText="Services filter" hideLabel value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} size="md"><SelectItem value="all" text="Filter" /><SelectItem value="active" text="Active" /><SelectItem value="pending" text="Pending" /><SelectItem value="inactive" text="Inactive" /></Select></div>
   <Button className="diagram-primary-action" kind="primary" size="md" renderIcon={Add} disabled={loading || !!error || !providers.length} onClick={() => { setOpen(true); setActiveSection("priced-provider-section"); setFormError(""); setSuccess(""); setMode(services.length ? "existing" : "new"); }}>Add service</Button>
  </div></PageHeading>
  {error && <><InlineNotification kind="error" title="Could not load services" subtitle={error} hideCloseButton /><Button kind="ghost" onClick={() => void load()}>Retry</Button></>}
  {success && <InlineNotification kind="success" title={success} onClose={() => setSuccess("")} />}
  {!loading && !error && !providers.length && <p className="resource-page-note">No active provider is linked to your assigned organisation. A provider must be linked before you can add services.</p>}
  {open && <RegistrationModal layout="entity" open={open} size="md" preventCloseOnClickOutside onClose={() => { if (!saving) setOpen(false); }}>
   <div className="member-create-panel entity-registration-panel">
    <RegistrationHeader eyebrow="Service management" title="Add service" description="Capture provider, service, cost, and validity information." busy={saving} onClose={() => setOpen(false)} />
    {formError && <InlineNotification kind="error" lowContrast title="Could not save service" subtitle={formError} onClose={() => setFormError("")} />}
    <RegistrationForm className=" entity-registration-form" onSubmit={submit}>
     <FormNavigation steps={[["priced-provider-section", "Provider"], ["priced-service-section", "Service information"], ["priced-validity-section", "Cost and validity"]]} activeSection={activeSection} onSelect={setActiveSection} label="Service form sections" />
     <div className="member-form-sections">
      <FormSection id="priced-provider-section" title={<> Provider </>} icon={<Hospital size={19} />}><div className="member-section-grid">
       <Select size="sm" id="priced-provider" labelText="Provider / organisation" value={provider} onChange={(event) => setProvider(event.target.value)} required disabled={saving}><SelectItem value="" text="Select provider" />{providers.map((p) => <SelectItem key={p.id} value={String(p.id)} text={`${p.name} (${p.code})`} />)}</Select>
      </div></FormSection>
      <FormSection id="priced-service-section" title={<> Service information </>} icon={<Plan size={19} />}><div className="member-section-grid">
       <Select size="sm" id="priced-mode" labelText="Service" value={mode} onChange={(event) => setMode(event.target.value)} disabled={saving}><SelectItem value="existing" text="Use existing service" /><SelectItem value="new" text="Create new service" /></Select>
       {mode === "existing" ? <Select size="sm" id="priced-service" name="service_id" labelText="Service name" required disabled={saving}><SelectItem value="" text="Select service" />{services.map((s) => <SelectItem key={s.id} value={String(s.id)} text={`${s.service_name} (${s.service_code})`} />)}</Select> : <>
        <TextInput size="sm" id="priced-name" name="service_name" labelText="Service name" required disabled={saving} />
        <TextInput size="sm" id="priced-code" name="service_code" labelText="Service code" required disabled={saving} />
        <TextInput size="sm" id="priced-type" name="service_type" labelText="Service type" required disabled={saving} />
        <TextArea id="priced-description" name="description" labelText="Description (optional)" rows={3} disabled={saving} />
       </>}
      </div></FormSection>
      <FormSection id="priced-validity-section" title={<> Cost and validity </>} icon={<Information size={19} />}><div className="member-section-grid">
       <TextInput size="sm" id="priced-cost" name="service_cost" labelText="Service cost (UGX / unit)" type="number" min="0" max="9999999999999.99" step="0.01" required disabled={saving} />
       <TextInput size="sm" id="priced-from" name="effective_from" labelText="Effective from" type="date" defaultValue={currentDate()} required disabled={saving} />
       <TextInput size="sm" id="priced-to" name="effective_to" labelText="Effective to (optional)" type="date" disabled={saving} />
       <TextArea id="priced-remarks" name="remarks" labelText="Remarks (optional)" rows={3} disabled={saving} />
      </div></FormSection>
     </div>
     <FormActions><Button type="button" kind="secondary" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" renderIcon={ArrowRight} disabled={saving || !provider}>{saving ? "Saving…" : "Save service and cost"}</Button></FormActions>
    </RegistrationForm>
   </div>
  </RegistrationModal>}
  <div className="selection-toolbar resource-selection-toolbar resource-actions-bar">
   <span>{selected ? "1 service selected" : "Select a service to view details"}</span>
   <Button kind="ghost" size="sm" renderIcon={Renew} disabled={loading} onClick={() => void load()}>Refresh</Button>
   {selected && <Button kind="danger--ghost" size="sm" disabled={deleting} onClick={() => void deleteSelected()}>{deleting ? "Deleting…" : "Delete"}</Button>}
   {selected && <button className="toolbar-close" aria-label="Clear selection" onClick={() => setSelectedID(null)}>×</button>}
  </div>
  <div className="resource-master-detail"><div className="resource-table-wrap"><table className="resource-table"><thead><tr><th aria-label="Row selection" /><th>Service code</th><th>Service</th><th>Organisation</th><th>Cost (UGX)</th><th>Effective from</th><th>Status</th><th>Actions</th></tr></thead><tbody>{!loading && !error && pageItems.map((item) => <tr key={item.id} className={selectedID === item.id ? "selected" : ""} onClick={() => setSelectedID(selectedID === item.id ? null : item.id)}>
   <td onClick={(event) => event.stopPropagation()}><Checkbox id={`provider-service-${item.id}`} labelText={`Select ${item.service_name}`} hideLabel checked={selectedID === item.id} onChange={(_, { checked }) => setSelectedID(checked ? item.id : null)} /></td>
   <td>{item.service_code}</td><td>{item.service_name}</td><td>{item.provider_name}</td><td>{cost(item.service_cost)}</td><td>{item.effective_from}</td><td>{item.status}</td><td><Button kind="ghost" size="sm" hasIconOnly renderIcon={View} iconDescription={`View ${item.service_name}`} onClick={(event) => { event.stopPropagation(); setSelectedID(item.id); }} /></td>
  </tr>)}</tbody></table>
  {loading && <div className="resource-empty" role="status"><Hospital size={28} /><p>Loading services from the database…</p></div>}
  {!loading && !error && !visible.length && <div className="resource-empty"><Hospital size={28} /><p>{items.length ? "No services match your search or filter." : "No services found. Add a service to get started."}</p></div>}
  </div><aside className={`resource-context${selected ? " open" : ""}`} aria-hidden={!selected}>{selected ? <>
   <header><h2>{selected.service_name}</h2><button aria-label="Close details" onClick={() => setSelectedID(null)}>×</button></header>
   <div className="resource-context-icon"><Hospital size={28} /></div>
   <dl>{[["Service code", selected.service_code], ["Organisation", selected.provider_name], ["Cost (UGX / unit)", cost(selected.service_cost)], ["Effective from", selected.effective_from], ["Effective to", selected.effective_to ?? "No end date"], ["Status", selected.status]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </> : <div className="context-empty"><div><Hospital size={34} /></div><h2>No service selected</h2><p>Select a service to view its cost, provider and effective dates.</p></div>}</aside></div>
  <ListPageFooter><span>Showing {visible.length ? (currentPage - 1) * 25 + 1 : 0}–{Math.min(currentPage * 25, visible.length)} of {visible.length} services</span><div className="resource-pagination"><Button kind="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</Button><b>Page {currentPage} of {pageCount}</b><Button kind="ghost" size="sm" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</Button></div></ListPageFooter>
 </ListPage>;
}
