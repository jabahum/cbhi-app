import { GroupMembershipFields, readGroupMembershipCounts } from "./GroupMembershipFields";
import { RegistrationForm, useGuardedClose } from "../layout/Registration";
import { FormActions, FormSection, RegistrationHeader } from "../layout/Registration";
import { FormEvent, useEffect, useState } from "react";
import { Button, InlineNotification, Select, SelectItem, TextInput } from "@carbon/react";
import { ArrowRight, Group, Location, Phone, Settings } from "@carbon/icons-react";
import { getGroupPremium, groupPaymentFrequencyLabels, listActiveGroupTypes, updateGroup, type GroupPremiumSchedule } from "../../api/groups";
import type { GroupRecord } from "../../api/resources";
import type { GroupType } from "../../types/api";
import { apiErrorFields } from "../../api/client";
import { apiFieldErrors, checkContactFields, contactBlurHandler, legacyFormatWarning, type FieldErrors } from "../../validation";

import { formatNumber } from "../../utils/numberFormat";

const locations = [
  ["country", "Country"], ["sub_region", "Sub-region"], ["district", "District"],
  ["county", "County"], ["subcounty", "Subcounty"], ["parish", "Parish"], ["village", "Village"],
] as const;

function GroupEnrollmentDetails({ enrollment }: { enrollment: NonNullable<GroupRecord["enrollment"]> }) {
  const [premium, setPremium] = useState<GroupPremiumSchedule | null>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getGroupPremium(enrollment.id)
      .then((schedule) => { if (active) setPremium(schedule); })
      .catch((cause: Error) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [enrollment.id]);

  const copayment = (type: "IPD" | "OPD") => {
    const amount = enrollment.copayments.find((item) => item.service_type === type)?.copayment_amount;
    return amount === undefined ? "" : formatNumber(amount);
  };

  const fields = [
    ["Package", enrollment.package_name || String(enrollment.policy_id)],
    ["Start date", enrollment.start_date],
    ["End date", enrollment.end_date],
    ["IPD copayment (UGX)", copayment("IPD")],
    ["OPD copayment (UGX)", copayment("OPD")],
  ];
  if (premium) {
    fields.push(
      ["Amount to pay (UGX)", formatNumber(premium.total_premium_amount)],
      ["Group payment frequency", groupPaymentFrequencyLabels[premium.payment_frequency]],
      ["Payment type at enrollment", premium.initial_payment_type === "FULL" ? "Full payment" : premium.initial_payment_type === "PARTIAL" ? "Partial payment" : "No payment at enrollment"],
    );
    const payment = premium.initial_payment;
    if (payment) {
      fields.push(
        ["Amount paid at enrollment (UGX)", formatNumber(payment.amount_received)],
        ["Payment method", payment.payment_method.toLowerCase().replaceAll("_", " ")],
        ["Payment date", payment.payment_date],
        ["Receipt number", payment.receipt_number],
        ["Transaction reference", payment.payment_reference],
      );
    }
  }

  return <div className="member-section-grid">
    {fields.map(([label, value], index) => <TextInput key={label} id={`edit-group-enrollment-${index}`} size="sm" labelText={label} value={value} readOnly />)}
    {error && <InlineNotification className="member-section-notification" kind="error" title="Could not load group premium" subtitle={error} lowContrast hideCloseButton />}
    {!error && premium === undefined && <p className="member-section-notification" role="status">Loading group premium…</p>}
    {premium === null && <p className="member-section-notification">No group premium schedule.</p>}
  </div>;
}

export function GroupEditPanel({ group, updatedBy, onClose, onUpdated }: { group: GroupRecord; updatedBy: string; onClose: () => void; onUpdated: () => void }) {
  const guardClose = useGuardedClose();
  const [types, setTypes] = useState<GroupType[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedType, setSelectedType] = useState("");
  const [activeSection, setActiveSection] = useState("edit-group-information");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fieldProps = (name: string, kind: "phone" | "email", stored?: string | null) => ({ invalid: Boolean(fieldErrors[name]), invalidText: fieldErrors[name], onChange: () => setFieldErrors((current) => ({ ...current, [name]: "" })), onBlur: contactBlurHandler(name, kind, setFieldErrors, stored) });
  useEffect(() => { listActiveGroupTypes().then((items) => { setTypes(items); setSelectedType(items.find((item) => item.id === group.group_type_id)?.type_name ?? ""); }).catch((cause: Error) => setError(cause.message)); }, [group.group_type_id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const data = new FormData(event.currentTarget); const value = (key: string) => String(data.get(key) ?? "").trim();
    // Unchanged values are not re-validated, so legacy data never blocks a save.
    const contact = checkContactFields(data, [{ name: "phone_number", kind: "phone" }, { name: "email", kind: "email" }], { phone_number: group.phone_number ?? "", email: group.email ?? "" });
    setFieldErrors(contact.errors);
    if (Object.keys(contact.errors).length > 0) return;
    setSaving(true);
    try {
      await updateGroup(group.id, { ...readGroupMembershipCounts(data), group_name: value("group_name"), group_type: value("group_type"), registration_date: value("registration_date") || null, registration_number: value("registration_number") || null, phone_number: contact.values.phone_number, email: contact.values.email, status: value("status"), is_current: true, updated_by: updatedBy });
      onUpdated();
    } catch (cause) { setFieldErrors((current) => ({ ...current, ...apiFieldErrors(apiErrorFields(cause)) })); setError(cause instanceof Error ? cause.message : "Group update failed."); }
    finally { setSaving(false); }
  }

  const steps = [["edit-group-information", "Group information", "Registration and classification"], ["edit-group-membership", "Group membership", "Total members and gender counts"], ["edit-group-contact", "Contact information", "Phone and email details"], ["edit-group-location", "Location details", "Group’s primary location"], ["edit-group-enrollment", "Package enrollment", "Coverage, copayments, and premiums"], ["edit-group-account", "Account status", "Current group status"]];

  return <div className="member-create-panel group-registration-panel"><RegistrationHeader eyebrow={<> Group management </>} title={<> Edit community group </>} description={<> Review saved details and update registration information for {group.group_name}. </>} onClose={onClose} />{error && <InlineNotification kind="error" lowContrast title="Could not update group" subtitle={error} onClose={() => setError("")} />}<RegistrationForm className=" group-registration-form" onSubmit={submit}>
    <aside className="member-step-rail" aria-label="Group edit sections"><ol>{steps.map(([id, title, description], index) => <li key={id} className={activeSection === id ? "active" : ""}><a href={`#${id}`} onClick={() => setActiveSection(id)}><span>{index + 1}</span><div><strong>{title}</strong><small>{description}</small></div></a></li>)}</ol><div className="member-help"><b>Need help?</b><p>Contact your system administrator if you need assistance updating this group.</p><button type="button">View help guide <span aria-hidden="true">↗</span></button></div></aside>
    <div className="member-form-sections">
      <FormSection id="edit-group-information" title={<> Group information </>} icon={<Group size={19} />}><div className="member-section-grid">
        <TextInput size="sm" id="edit-group-name" name="group_name" labelText="Group name" defaultValue={group.group_name} required />
        <Select size="sm" id="edit-group-type" name="group_type" labelText="Group type" value={selectedType} onChange={(event) => setSelectedType(event.target.value)} required><SelectItem value="" text="Select group type" />{types.map((type) => <SelectItem key={type.id} value={type.type_name} text={type.type_name} />)}</Select>
        <TextInput size="sm" id="edit-registration-number" name="registration_number" labelText="Registration number" defaultValue={group.registration_number ?? ""} />
        <TextInput size="sm" id="edit-registration-date" name="registration_date" type="date" labelText="Registration date" defaultValue={group.registration_date?.slice(0, 10) ?? ""} />
      </div></FormSection>
      <GroupMembershipFields id="edit-group-membership" counts={group} />
      <FormSection id="edit-group-contact" title={<> Contact information </>} icon={<Phone size={19} />}><div className="member-section-grid"><TextInput size="sm" id="edit-group-phone" name="phone_number" type="tel" labelText="Phone number" defaultValue={group.phone_number ?? ""} {...fieldProps("phone_number", "phone", group.phone_number ?? "")} warn={!fieldErrors.phone_number && Boolean(legacyFormatWarning("phone", group.phone_number))} warnText={legacyFormatWarning("phone", group.phone_number)} /><TextInput size="sm" id="edit-group-email" name="email" type="email" labelText="Email address" maxLength={254} defaultValue={group.email ?? ""} {...fieldProps("email", "email", group.email ?? "")} warn={!fieldErrors.email && Boolean(legacyFormatWarning("email", group.email))} warnText={legacyFormatWarning("email", group.email)} /></div></FormSection>
      <FormSection id="edit-group-location" title="Primary location" icon={<Location size={19} />}>
        <div className="member-section-grid">
          {locations.map(([level, label]) => <TextInput key={level} id={`edit-group-${level}`} size="sm" labelText={label} value={group.address?.[level] ?? ""} readOnly />)}
        </div>
      </FormSection>
      <FormSection id="edit-group-enrollment" title="Package enrollment" icon={<Group size={19} />}>
        {group.enrollment ? <GroupEnrollmentDetails key={group.enrollment.id} enrollment={group.enrollment} /> : <div className="member-section-grid"><p>No package enrollment.</p></div>}
      </FormSection>
      <FormSection id="edit-group-account" title={<> Account status </>} icon={<Settings size={19} />}><div className="member-section-grid"><Select size="sm" id="edit-group-status" name="status" labelText="Status" defaultValue={group.status}><SelectItem value="active" text="Active" /><SelectItem value="pending" text="Pending" /><SelectItem value="inactive" text="Inactive" /></Select></div></FormSection>
    </div>
    <FormActions><Button type="button" kind="secondary" onClick={guardClose(onClose)}>Cancel</Button><Button type="submit" renderIcon={ArrowRight} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button></FormActions>
  </RegistrationForm></div>;
}
