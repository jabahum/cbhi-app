import { useEffect, useState, type FormEvent } from "react";
import { Button, InlineNotification, Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, TextInput } from "@carbon/react";
import { ChartLine, Save } from "@carbon/icons-react";
import { FormActions, FormSection, RegistrationForm } from "../layout/Registration";
import { ListPage, PageHeading } from "../layout/ListPage";
import { listAdministrativeCosts, saveAdministrativeCost, type AdministrativeCost } from "../../api/administrativeCosts";
import "./AdministrativeCosts.css";

const currentMonth = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const formatMonth = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString("en-UG", { month: "long", year: "numeric" });
const currency = (amount: number) => amount.toLocaleString("en-UG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function AdministrativeCosts({ searchQuery = "" }: { searchQuery?: string }) {
  const [month, setMonth] = useState(currentMonth);
  const [amount, setAmount] = useState("");
  const [costs, setCosts] = useState<AdministrativeCost[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function load() {
    setLoading(true); setError("");
    listAdministrativeCosts().then(setCosts).catch((cause: Error) => setError(cause.message)).finally(() => setLoading(false));
  }
  useEffect(load, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    if (!event.currentTarget.reportValidity()) return;
    setSaving(true);
    try {
      const saved = await saveAdministrativeCost(month, Number(amount));
      setCosts(current => [...current.filter(cost => cost.id !== saved.id), saved].sort((a, b) => b.month.localeCompare(a.month) || a.organisation_name.localeCompare(b.organisation_name)));
      setNotice(`Administrative costs for ${formatMonth(saved.month)} saved for ${saved.organisation_name}.`);
      setAmount("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save administrative cost."); }
    finally { setSaving(false); }
  }
  const visible = costs.filter(cost => `${formatMonth(cost.month)} ${cost.organisation_name} ${cost.amount}`.toLowerCase().includes(searchQuery.toLowerCase()));
  return <ListPage className="administrative-costs-page">
    <PageHeading><div><p className="eyebrow">Financial records</p><h1>Administrative costs</h1><p>Record the amount spent on administration each month.</p></div></PageHeading>
    {error && <InlineNotification kind="error" title="Administrative costs need attention" subtitle={error} lowContrast onClose={() => setError("")} />}
    {notice && <InlineNotification kind="success" title="Costs saved" subtitle={notice} lowContrast onClose={() => setNotice("")} />}
    <RegistrationForm onSubmit={submit} className="administrative-cost-form">
      <FormSection id="administrative-cost-form-section" title="Monthly administrative costs" icon={<ChartLine size={19} />}>
        <p className="administrative-cost-form-note">Saved against your primary organisation. Saving the same month again updates its amount.</p>
        <div className="member-section-grid administrative-cost-fields">
          <TextInput size="sm" id="administrative-cost-month" name="month" type="month" labelText="Month" value={month} max={currentMonth()} min="0001-01" onChange={event => setMonth(event.target.value)} required disabled={saving} />
          <TextInput size="sm" id="administrative-cost-amount" name="amount" type="number" labelText="Amount spent (UGX)" value={amount} min={0} max={999999999999.99} step="0.01" onChange={event => setAmount(event.target.value)} required disabled={saving} />
        </div>
      </FormSection>
      <FormActions><Button size="sm" type="submit" renderIcon={Save} disabled={saving}>{saving ? "Saving…" : "Save costs"}</Button></FormActions>
    </RegistrationForm>
    <section className="administrative-cost-history" aria-labelledby="administrative-cost-history-title" aria-busy={loading}>
      <h2 id="administrative-cost-history-title">Saved monthly costs</h2>
      {loading ? <p role="status">Loading administrative costs…</p> : <>
        <TableContainer className="administrative-cost-table"><Table size="sm" aria-label="Saved monthly administrative costs">
          <TableHead><TableRow><TableHeader>Month</TableHeader><TableHeader>Organisation</TableHeader><TableHeader>Amount spent (UGX)</TableHeader></TableRow></TableHead>
          <TableBody>{visible.map(cost => <TableRow key={cost.id}><TableCell>{formatMonth(cost.month)}</TableCell><TableCell>{cost.organisation_name}</TableCell><TableCell>{currency(cost.amount)}</TableCell></TableRow>)}</TableBody>
        </Table></TableContainer>
        {!visible.length && <p>No administrative costs found.</p>}
        {error && <Button size="sm" kind="ghost" onClick={load}>Reload records</Button>}
      </>}
    </section>
  </ListPage>;
}
