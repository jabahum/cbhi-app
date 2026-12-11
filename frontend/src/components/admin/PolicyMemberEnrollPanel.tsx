import { EnrollmentPaymentFields, enrollmentPayment } from "./EnrollmentPaymentFields";
import { FormEvent, useEffect, useState } from "react";
import { Button, Checkbox, InlineNotification, Select, SelectItem, TextInput } from "@carbon/react";
import { Close, UserFollow } from "@carbon/icons-react";
import { FormActions, useGuardedClose } from "../layout/Registration";
import { enrollPolicyMember, getMemberRegistrationDetails, searchActiveGroups, listEnrollmentPolicies, listPolicyPrincipals, listRelationshipTypes } from "../../api/resources";
import type { GroupRecord, MemberRecord, PolicyRecord, PrincipalPolicyMember, RelationshipTypeRecord } from "../../api/resources";

export function PolicyMemberEnrollPanel({ member, createdBy, onClose, onEnrolled }: { member: MemberRecord; createdBy: string; onClose: () => void; onEnrolled: () => void }) {
  const guardClose = useGuardedClose();
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [relationshipTypes, setRelationshipTypes] = useState<RelationshipTypeRecord[]>([]);
  const [principal, setPrincipal] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState("");
  const [principals, setPrincipals] = useState<PrincipalPolicyMember[]>([]);
  const [loadingPrincipals, setLoadingPrincipals] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [groupTerm, setGroupTerm] = useState<GroupRecord["enrollment"]>();
  const [useGroup, setUseGroup] = useState(false);
  const funding = useGroup ? groupTerm : undefined;
  const availablePrincipals = principals.filter((item) => item.group_enrollment_id === funding?.id);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    let current = true;
    getMemberRegistrationDetails(member.id).then(async (details) => {
      const number = details.group_assignment?.group_number;
      if (!number) return;
      const groups = await searchActiveGroups(number);
      if (current) setGroupTerm(groups.find((item) => item.group_number === number)?.enrollment);
    }).catch((cause: Error) => { if (current) setError(cause.message); });
    return () => { current = false; };
  }, [member.id]);
  useEffect(() => { Promise.all([listEnrollmentPolicies(), listRelationshipTypes()]).then(([policyItems, typeItems]) => { setPolicies(policyItems.filter((item) => item.status.toLowerCase() === "active")); setRelationshipTypes(typeItems); }).catch((cause: Error) => setError(cause.message)).finally(() => setLoading(false)); }, []);

  function choosePolicy(policyID: string) {
    setSelectedPolicy(policyID); setPrincipals([]);
    if (!policyID) return;
    setLoadingPrincipals(true);
    listPolicyPrincipals(Number(policyID)).then(setPrincipals).catch((cause: Error) => setError(cause.message)).finally(() => setLoadingPrincipals(false));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    const data = new FormData(event.currentTarget); const value = (key: string) => String(data.get(key) ?? "").trim();
    const effectiveDate = value("effective_date"); const expiryDate = value("expiry_date");
    if (expiryDate && expiryDate < effectiveDate) { setError("Expiry date cannot precede effective date."); setSaving(false); return; }
    try {
      await enrollPolicyMember({ ...(funding ? { group_enrollment_id: funding.id } : principal ? { payment: enrollmentPayment(data) } : {}), member_id: member.id, policy_id: Number(selectedPolicy), relationship_type: principal ? null : Number(value("relationship_type")), principal_policy_member_id: principal ? null : Number(value("principal_policy_member_id")), is_principal: principal, effective_date: effectiveDate, expiry_date: expiryDate || null, status: "active", created_by: createdBy });
      onEnrolled();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Member enrollment failed."); }
    finally { setSaving(false); }
  }

  return <div className="group-create-panel"><header><div><p className="eyebrow">Package enrollment</p><h2>Enroll member</h2></div><Button kind="ghost" hasIconOnly iconDescription="Close form" renderIcon={Close} onClick={onClose} /></header><p>Enroll <strong>{member.first_name} {member.last_name}</strong> in a package.</p>{error && <InlineNotification kind="error" lowContrast title="Could not enroll member" subtitle={error} onClose={() => setError("")} />}<form onSubmit={submit}>
    <Checkbox id="enrollment-principal" labelText="Principal package member" checked={principal} onChange={(_, data) => setPrincipal(data.checked)} />
    {groupTerm && <Checkbox id="enrollment-group-funded" labelText="Use the group premium" checked={useGroup} onChange={(_, data) => {
      setUseGroup(data.checked);
      choosePolicy(data.checked ? String(groupTerm.policy_id) : "");
    }} />}
    <div className="member-section-grid enrollment-payment-grid">
    <Select id="enrollment-policy" name="policy_id" labelText="Package" disabled={loading || Boolean(funding)} value={selectedPolicy} onChange={(event) => choosePolicy(event.target.value)} required><SelectItem value="" text={loading ? "Loading packages…" : "Select package"} />{policies.map((item) => <SelectItem key={item.id} value={String(item.id)} text={`${item.policy_code} — ${item.name}`} />)}</Select>
    <TextInput id="enrollment-effective-date" name="effective_date" type="date" labelText="Start date" key={funding?.id ?? "individual"} min={funding?.start_date} max={funding?.end_date} defaultValue={funding && funding.start_date > today ? funding.start_date : today} required />
    <TextInput id="enrollment-expiry-date" name="expiry_date" type="date" labelText="End date" key={funding?.id ?? "individual-end"} min={funding?.start_date} max={funding?.end_date} defaultValue={funding?.end_date} required={Boolean(funding)} />
    </div>
    {principal && !funding && <EnrollmentPaymentFields policyID={selectedPolicy} payer={`${member.first_name} ${member.last_name}`} />}
    {!principal && <><Select id="enrollment-principal-member" name="principal_policy_member_id" labelText="Principal member" disabled={!selectedPolicy || loadingPrincipals} required><SelectItem value="" text={loadingPrincipals ? "Loading principal members…" : availablePrincipals.length ? "Select principal member" : "No principal member enrolled in this package"} />{availablePrincipals.map((item) => <SelectItem key={item.policy_member_id} value={String(item.policy_member_id)} text={`${item.member_name}${item.member_number ? ` (${item.member_number})` : ""}`} />)}</Select>
    <Select id="enrollment-relationship" name="relationship_type" labelText="Relationship to principal" required><SelectItem value="" text="Select relationship type" />{relationshipTypes.map((item) => <SelectItem key={item.id} value={String(item.id)} text={`${item.code} — ${item.description}`} />)}</Select></>}
    <FormActions><Button type="button" kind="secondary" disabled={saving} onClick={guardClose(onClose)}>Cancel</Button><Button type="submit" renderIcon={UserFollow} disabled={saving || loading || policies.length === 0 || (!principal && selectedPolicy !== "" && availablePrincipals.length === 0)}>{saving ? "Enrolling…" : "Enroll member"}</Button></FormActions>
  </form></div>;
}
