import { REPORT_CATEGORY } from "../reports/reportCategory";
import { useEffect, useState, type FormEvent } from "react";
import { Button, InlineNotification, Table, TableBody, TableContainer, TableHead, TableHeader, TableRow, TextInput, Select, SelectItem, Modal } from "@carbon/react";
import { ChartLine, Save, Add, TrashCan, Download } from "@carbon/icons-react";
import { FormActions, FormSection, RegistrationForm, RegistrationModal, RegistrationHeader } from "../layout/Registration";
import { ListPage, PageHeading, TableSearch } from "../layout/ListPage";
import { administrativeCostEntries, administrativeCostTypeLabel, listAdministrativeCosts, saveAdministrativeCost, deleteAdministrativeCost, type AdministrativeCost, type FinancialDetails } from "../../api/administrativeCosts";
import "./AdministrativeCosts.css";
import { downloadFinancialRecordsCSV } from "./financialRecordsCSV";

const addCostsTitle = "Additional Revenue and Costs";

const currentMonth = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const formatMonth = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString("en-UG", { month: "long", year: "numeric" });
const currency = (amount: number) => amount.toLocaleString("en-UG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function AdministrativeCosts({ searchQuery = "", onSearchChange }: { searchQuery?: string; onSearchChange: (value: string) => void }) {
  const [editing, setEditing] = useState<AdministrativeCost | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [costs, setCosts] = useState<AdministrativeCost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState<AdministrativeCost | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  function load() {
    setLoading(true); setError("");
    listAdministrativeCosts().then(setCosts).catch((cause: Error) => setError(cause.message)).finally(() => setLoading(false));
  }
  useEffect(load, []);
  function saved(cost: AdministrativeCost) {
    setCosts(current => [...current.filter(row => row.id !== cost.id), cost].sort((a,b) => b.month.localeCompare(a.month) || a.organisation_name.localeCompare(b.organisation_name)));
    setNotice(`Costs for ${formatMonth(cost.month)} saved for ${cost.organisation_name}.`);
    setOpen(false); setEditing(null); setBusy(false);
  }
  async function remove() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true); setDeleteError("");
    try {
      await deleteAdministrativeCost(deleting.id);
      setCosts(current => current.filter(cost => cost.id !== deleting.id));
      setNotice(`Costs for ${formatMonth(deleting.month)} deleted.`); setDeleting(null);
    } catch (cause) { setDeleteError(cause instanceof Error ? cause.message : "Could not delete costs."); }
    finally { setDeleteBusy(false); }
  }
  const visible = costs.filter(cost => `${formatMonth(cost.month)} ${cost.organisation_name} ${cost.amount} ${cost.details?.scheme_name ?? ""} ${cost.details?.facility_name ?? ""} ${administrativeCostEntries(cost).map(entry => `${administrativeCostTypeLabel(entry)} ${entry.amount}`).join(" ")} ${cost.details?.hr_cost ?? ""} ${(cost.details?.revenues ?? []).map(entry => `${entry.type} ${entry.category} ${entry.source} ${entry.entity_name} ${entry.amount}`).join(" ")}`.toLowerCase().includes(searchQuery.toLowerCase()));
  return <ListPage className="administrative-costs-page">
    <PageHeading><div><p className="eyebrow">Financial records</p><h1>Administrative costs</h1><p>Manage revenue and monthly costs for your assigned scheme and facility.</p></div></PageHeading>
    {error && <InlineNotification kind="error" title="Could not load financial records" subtitle={error} lowContrast onClose={() => setError("")} />}
    {notice && <InlineNotification kind="success" title="Financial records updated" subtitle={notice} lowContrast onClose={() => setNotice("")} />}
    {open && <RegistrationModal open size="lg" className="financial-cost-modal" preventCloseOnClickOutside aria-label={editing ? "Edit costs" : addCostsTitle} onClose={() => { if (!busy) setOpen(false); }}>
      <FinancialCostForm record={editing} onSaved={saved} onCancel={() => { if (!busy) setOpen(false); }} onBusyChange={setBusy} />
    </RegistrationModal>}
    {deleting && <Modal open danger size="sm" modalHeading="Delete financial record?" primaryButtonText={deleteBusy ? "Deleting…" : "Delete"} secondaryButtonText="Cancel" primaryButtonDisabled={deleteBusy} preventCloseOnClickOutside onRequestClose={() => { if (!deleteBusy) setDeleting(null); }} onRequestSubmit={() => void remove()}>
      <p>Delete costs for {formatMonth(deleting.month)} at {deleting.details?.facility_name ?? deleting.organisation_name}? This removes the costs and revenue entries in this record.</p>
      {deleteError && <InlineNotification kind="error" title="Could not delete record" subtitle={deleteError} hideCloseButton />}
    </Modal>}
    <section className="administrative-cost-history" aria-labelledby="administrative-cost-history-title" aria-busy={loading}>
      <div className="financial-records-toolbar"><h2 id="administrative-cost-history-title">Saved financial records</h2><div className="financial-records-toolbar-actions"><TableSearch id="administrative-costs-search" label="Search costs" value={searchQuery} onChange={onSearchChange} /><Button size="sm" kind="tertiary" renderIcon={Download} disabled={loading || !visible.length} onClick={() => downloadFinancialRecordsCSV(visible)}>Export CSV</Button><Button size="sm" renderIcon={Add} onClick={() => { setEditing(null); setBusy(false); setOpen(true); }}>Add costs</Button></div></div>
      {loading ? <p role="status">Loading administrative costs…</p> : <>
        <TableContainer className="administrative-cost-table"><Table size="sm" aria-label="Saved monthly administrative costs">
          <TableHead><TableRow><TableHeader>Category</TableHeader><TableHeader>Month</TableHeader><TableHeader>Organisation</TableHeader><TableHeader>Scheme</TableHeader><TableHeader>Facility</TableHeader><TableHeader>Cost type</TableHeader><TableHeader>Administration costs (UGX)</TableHeader><TableHeader>HR costs (UGX)</TableHeader><TableHeader>Revenue type</TableHeader><TableHeader>Revenue category</TableHeader><TableHeader>Revenue source</TableHeader><TableHeader>Revenue amount / value (UGX)</TableHeader><TableHeader>Actions</TableHeader></TableRow></TableHead>
          <TableBody>{visible.map(cost => <FinancialRecordRows key={cost.id} cost={cost}
            onEdit={() => { setEditing(cost); setBusy(false); setOpen(true); }}
            onDelete={() => { setDeleting(cost); setDeleteError(""); }} />)}</TableBody>
        </Table></TableContainer>
        {!visible.length && <p>No administrative costs found. Select Add costs to create a record.</p>}
        {error && <Button size="sm" kind="ghost" onClick={load}>Reload records</Button>}
      </>}
    </section>
  </ListPage>;
}

// Cost and revenue entries each appear once; shared record cells span the rows.
export function FinancialRecordRows({ cost, onEdit, onDelete }: { cost: AdministrativeCost; onEdit: () => void; onDelete: () => void }) {
  const costEntries = administrativeCostEntries(cost);
  const entries = Array.from({ length: Math.max(costEntries.length, cost.details?.revenues?.length ?? 0) }, (_, index) => cost.details?.revenues?.[index] ?? null);
  const recordedCurrency = (amount: number | null | undefined) => amount == null ? "Not recorded" : currency(amount);
  return <>{entries.map((entry, index) => <TableRow key={`${cost.id}-${index}`}>
    {index === 0 && <>
      <td rowSpan={entries.length}>{REPORT_CATEGORY}</td>
      <td rowSpan={entries.length}>{formatMonth(cost.month)}</td>
      <td rowSpan={entries.length}>{cost.organisation_name}</td>
      <td rowSpan={entries.length}>{cost.details?.scheme_name ?? "Legacy record"}</td>
      <td rowSpan={entries.length}>{cost.details?.facility_name ?? "—"}</td>
    </>}
    <td>{(costEntries[index] && administrativeCostTypeLabel(costEntries[index])) || (costEntries[index] ? "Not recorded" : "—")}</td>
    <td className="financial-amount">{costEntries[index] ? currency(costEntries[index].amount) : "—"}</td>
    {index === 0 && <td rowSpan={entries.length} className="financial-amount">{recordedCurrency(cost.details?.hr_cost)}</td>}
    <td>{entry?.type ?? "Not recorded"}</td>
    <td>{entry?.category ?? "Not recorded"}</td>
    <td>{entry ? `${entry.source}${entry.entity_name ? `: ${entry.entity_name}` : ""}` : "Not recorded"}</td>
    <td className="financial-amount">{recordedCurrency(entry?.amount)}</td>
    {index === 0 && <td rowSpan={entries.length}><div className="financial-record-actions">
      <Button kind="ghost" size="sm" aria-label={`Edit costs for ${formatMonth(cost.month)} at ${cost.organisation_name}`} onClick={onEdit}>Edit</Button>
      <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} aria-label={`Delete costs for ${formatMonth(cost.month)} at ${cost.organisation_name}`} onClick={onDelete}>Delete</Button>
    </div></td>}
  </TableRow>)}</>;
}

export function FinancialCostForm({ record: editing = null, onSaved, onCancel, onBusyChange }: { record?: AdministrativeCost | null; onSaved: (cost: AdministrativeCost) => void; onCancel: () => void; onBusyChange?: (busy: boolean) => void }) {
  const [revenueKeys, setRevenueKeys] = useState<number[]>(editing?.details?.revenues?.map((_, i) => i) ?? []);
  const [nextRevenueKey, setNextRevenueKey] = useState(editing?.details?.revenues?.length ?? 0);
  const [categories, setCategories] = useState<Record<number,string>>({});
  const [sources, setSources] = useState<Record<number,string>>({});
  const [month, setMonth] = useState(editing?.month ?? currentMonth());
  const initialCosts = editing ? administrativeCostEntries(editing) : [{ type: "", amount: undefined, description: "" }];
  const [costKeys, setCostKeys] = useState(() => initialCosts.map((_, index) => index));
  const [costTypes, setCostTypes] = useState<Record<number, string>>({});
  const [nextCostKey, setNextCostKey] = useState(initialCosts.length);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { onBusyChange?.(saving); }, [saving, onBusyChange]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!event.currentTarget.reportValidity()) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const details: FinancialDetails = {
      record_id: editing?.id,
      costs: costKeys.map(key => ({ type: value(`cost-type-${key}`), amount: Number(value(`cost-amount-${key}`)), description: value(`cost-description-${key}`) || undefined })), hr_cost: Number(value("hr_cost")),
      revenues: revenueKeys.map(key => ({type:value(`type-${key}`),category:value(`category-${key}`),source:value(`source-${key}`),entity_name:value(`entity-${key}`),amount:Number(value(`revenue-amount-${key}`)),description:value(`description-${key}`)})),
    };
    setSaving(true);
    try {
      const saved = await saveAdministrativeCost(month, Math.round(details.costs!.reduce((sum, entry) => sum + Math.round(entry.amount * 100), 0)) / 100, details);
      onSaved(saved);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save administrative cost."); }
    finally { setSaving(false); }
  }
  return <div className="member-create-panel financial-cost-panel">
    <RegistrationHeader eyebrow="Financial records" title={editing ? "Edit costs" : addCostsTitle} description="Capture revenue and monthly costs. Amounts are in UGX." busy={saving} onClose={onCancel} />
    {error && <InlineNotification kind="error" title="Could not save costs" subtitle={error} lowContrast onClose={() => setError("")} />}
    <RegistrationForm onSubmit={submit} className="administrative-cost-form">
      <FormSection id="administrative-cost-form-section" title="Reporting period and costs" icon={<ChartLine size={19} />}>
        <div className="member-section-grid administrative-cost-fields">
          <TextInput size="sm" id="administrative-cost-month" name="month" type="month" labelText="Month" value={month} max={currentMonth()} min="0001-01" onChange={event => setMonth(event.target.value)} required disabled={saving || !!editing} />
          {[["hr_cost","HR costs (UGX)"]].map(([key,label]) => <TextInput key={key} size="sm" id={key} name={key} type="number" labelText={label} min={0} max={999999999999.99} step="0.01" defaultValue={Number(editing?.details?.[key as keyof FinancialDetails] ?? 0)} required disabled={saving} />)}
        </div>
        {costKeys.map(key => {
          const type = costTypes[key] ?? initialCosts[key]?.type ?? "";
          return <fieldset key={key} className="financial-revenue-entry"><legend>Administrative costs</legend>
            <div className="member-section-grid administrative-cost-fields">
              <Select size="sm" id={`cost-type-${key}`} name={`cost-type-${key}`} labelText="Cost type" value={type} onChange={event => setCostTypes(types => ({ ...types, [key]: event.target.value }))} required disabled={saving}>
                <SelectItem value="" text="Select cost type" disabled />
                {["Airtime", "Transport", "Mobilization", "Other"].map(type => <SelectItem key={type} value={type} text={type} />)}
              </Select>
              {type === "Other" && <TextInput size="sm" id={`cost-description-${key}`} name={`cost-description-${key}`} labelText="Specify other cost" defaultValue={initialCosts[key]?.description} maxLength={250} required disabled={saving} />}
              <TextInput size="sm" id={`cost-amount-${key}`} name={`cost-amount-${key}`} type="number" labelText="Administration cost (UGX)" defaultValue={initialCosts[key]?.amount} min={0} max={999999999999.99} step="0.01" required disabled={saving} />
            </div>
            <Button kind="ghost" size="sm" type="button" disabled={saving || costKeys.length === 1} onClick={() => setCostKeys(keys => keys.filter(k => k !== key))}>Remove cost entry</Button>
          </fieldset>;
        })}
        <Button kind="tertiary" size="sm" type="button" disabled={saving || costKeys.length >= 100} onClick={() => { setCostKeys(keys => [...keys, nextCostKey]); setNextCostKey(key => key + 1); }}>Add cost entry</Button>
        <p className="administrative-cost-form-note">Add each administration cost separately. Scheme, facility and location information is linked automatically. Edit updates only the selected record.</p>
      </FormSection>
      <FormSection id="financial-revenues" title="Revenue information (optional)" icon={<ChartLine size={19} />}>
        {revenueKeys.map((key,index) => { const entry=editing?.details?.revenues?.[key];
          const source = sources[key] ?? (entry?.source === "Clients" ? "" : entry?.source) ?? "";
          const category = categories[key] ?? entry?.category ?? "Financial";
          return <fieldset key={key} className="financial-revenue-entry"><legend>Revenue entry {index+1}</legend><div className="member-section-grid administrative-cost-fields">
          <Select size="sm" id={`type-${key}`} name={`type-${key}`} labelText="Revenue type" defaultValue={entry?.type === "Copayments" || entry?.type === "Clients" ? "" : entry?.type ?? ""} required disabled={saving}><SelectItem value="" text="Select revenue type" disabled />{entry?.type === "Premiums" && <SelectItem value="Premiums" text="Premiums (existing entry)" />}{["Grants","Subsidies","Donations"].map(v=><SelectItem key={v} value={v} text={v}/>)}</Select>
          <Select size="sm" id={`category-${key}`} name={`category-${key}`} labelText="Revenue category" defaultValue={entry?.category ?? "Financial"} onChange={e=>setCategories(c=>({...c,[key]:e.target.value}))} disabled={saving}>{["Financial","In kind"].map(v=><SelectItem key={v} value={v} text={v}/>)}</Select>
          <Select size="sm" id={`source-${key}`} name={`source-${key}`} labelText="Revenue source" value={source} required onChange={e=>setSources(c=>({...c,[key]:e.target.value}))} disabled={saving}><SelectItem value="" text="Select revenue source" disabled />{["GoU","USG","Other"].map(v=><SelectItem key={v} value={v} text={v}/>)}</Select>
          {source === "Other" && <TextInput size="sm" id={`entity-${key}`} name={`entity-${key}`} labelText="Entity name (required for Other)" defaultValue={entry?.entity_name} maxLength={250} required disabled={saving}/>}
          <TextInput size="sm" id={`revenue-amount-${key}`} name={`revenue-amount-${key}`} type="number" labelText="Amount / in-kind estimated value (UGX)" defaultValue={entry?.amount} min={0} max={999999999999.99} step="0.01" required disabled={saving}/>
          {category === "In kind" && <TextInput size="sm" id={`description-${key}`} name={`description-${key}`} labelText="Contribution description (required for In kind)" defaultValue={entry?.description} maxLength={2000} required disabled={saving}/>}
        </div><Button kind="ghost" size="sm" type="button" disabled={saving} onClick={()=>setRevenueKeys(keys=>keys.filter(k=>k!==key))}>Remove revenue entry</Button></fieldset>; })}
        <Button kind="tertiary" size="sm" type="button" disabled={saving || revenueKeys.length>=100} onClick={()=>{setRevenueKeys(keys=>[...keys,nextRevenueKey]);setNextRevenueKey(key=>key+1);}}>Add revenue entry</Button>
      </FormSection>
      <FormActions><Button kind="secondary" size="sm" type="button" disabled={saving} onClick={onCancel}>Cancel</Button><Button size="sm" type="submit" renderIcon={Save} disabled={saving}>{saving ? "Saving…" : "Save financial details"}</Button></FormActions>
    </RegistrationForm>
  </div>;
}
