import { FormEvent, useEffect, useState } from "react";
import { Button, Checkbox, InlineNotification, RadioButton, RadioButtonGroup, Select, SelectItem, TextInput } from "@carbon/react";
import { Location as LocationIcon, Phone, Save, Security, User, UserFollow } from "@carbon/icons-react";
import { FormActions, FormSection, RegistrationHeader } from "../layout/Registration";
import { getMemberRegistrationDetails, listGroups, updateMember } from "../../api/resources";
import { listLocations } from "../../api/locations";
import type { GroupRecord, MemberRecord } from "../../api/resources";
import type { Location } from "../../types/api";

const optional = (data: FormData, key: string) => String(data.get(key) ?? "").trim() || null;
const levels = ["country", "sub_region", "district", "county", "subcounty", "parish", "village"] as const;
type Level = typeof levels[number];

export function MemberEditPanel({ member, updatedBy, onClose, onUpdated, onAddDependant, onEditEnrollment }: { member: MemberRecord; updatedBy: string; onClose: () => void; onUpdated: () => void; onAddDependant?: () => void; onEditEnrollment?: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deceased, setDeceased] = useState(Boolean(member.deceased));
  const [locations, setLocations] = useState<Location[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [address, setAddress] = useState<Record<Level, string>>({ country: "Uganda", sub_region: "", district: "", county: "", subcounty: "", parish: "", village: "" });
  const [addressType, setAddressType] = useState("RESIDENTIAL");
  const [affiliation, setAffiliation] = useState("household");
  const [groupNumber, setGroupNumber] = useState("");
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [gender, setGender] = useState(member.gender ?? "");
  const [activeSection, setActiveSection] = useState("edit-personal-information");

  useEffect(() => {
    Promise.all([listLocations(), listGroups(), getMemberRegistrationDetails(member.id)]).then(([locationItems, groupItems, details]) => {
      setLocations(locationItems); setGroups(groupItems.filter((group) => group.is_current && group.status.toLowerCase() === "active"));
      if (details.address) {
        setAddress({ country: "Uganda", sub_region: details.address.sub_region ?? "", district: details.address.district ?? "", county: details.address.county ?? "", subcounty: details.address.subcounty ?? "", parish: details.address.parish ?? "", village: details.address.village ?? "" });
        setAddressType(details.address.address_type_code || "RESIDENTIAL");
      }
      if (details.group_assignment?.group_number) { setAffiliation("group"); setGroupNumber(details.group_assignment.group_number); }
    }).catch((cause: Error) => setError(cause.message)).finally(() => setLoadingDetails(false));
  }, [member.id]);

  function optionsFor(level: Level) { const position = levels.indexOf(level); const parents = levels.slice(0, position); if (parents.some((parent) => !address[parent])) return []; return [...new Set(locations.filter((location) => parents.every((parent) => location[parent] === address[parent])).map((location) => location[level]).filter((value): value is string => Boolean(value)))].sort(); }
  function updateAddress(level: Level, value: string) { const position = levels.indexOf(level); setAddress((current) => ({ ...current, ...Object.fromEntries(levels.slice(position + 1).map((child) => [child, ""])), [level]: value })); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    try {
      await updateMember(member.id, {
        number: member.number ?? "",
        national_id_number: optional(data, "national_id_number"),
        first_name: value("first_name"), last_name: value("last_name"),
        gender: optional(data, "gender"), nationality: optional(data, "nationality"), date_of_birth: value("date_of_birth"),
        deceased, date_of_death: deceased ? optional(data, "date_of_death") : null,
        primary_phone_number: optional(data, "primary_phone_number"),
        alternate_phone_number: optional(data, "alternate_phone_number"),
        email: optional(data, "email"), occupation: optional(data, "occupation"),
        level_of_education: optional(data, "level_of_education"),
        photo_url: member.photo_url ?? null, biometric_id: member.biometric_id ?? null,
        status: value("status"), is_current: member.is_current ?? true, updated_by: updatedBy,
        address: { ...Object.fromEntries(levels.map((level) => [level, address[level] || null])), address_type_code: addressType },
        group_assignment: { group_number: affiliation === "group" ? groupNumber : "" },
      });
      onUpdated();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Member update failed."); }
    finally { setSaving(false); }
  }

  const steps = [
    ["edit-personal-information", "Personal information", "Basic details about the member"],
    ["edit-contact-information", "Contact information", "Phone, email and address"],
    ["edit-location-details", "Location details", "Member's place of residence"],
    ["edit-account-details", "Account details", "Status and enrollment"],
    ["edit-review-confirm", "Review and confirm", "Verify and save"],
  ];

  return <div className="member-create-panel"><RegistrationHeader eyebrow={<> Member management </>} title={<> Edit member </>} description={<> Update all details captured during member registration. </>} onClose={onClose} busy={saving} />{error && <InlineNotification kind="error" lowContrast title="Could not update member" subtitle={error} onClose={() => setError("")} />}<form className="member-registration-form" onSubmit={submit}>
    <aside className="member-step-rail" aria-label="Edit member sections"><ol>{steps.map(([id, title, description], index) => <li key={id} className={activeSection === id ? "active" : ""}><a href={`#${id}`} onClick={() => setActiveSection(id)}><span>{index + 1}</span><div><strong>{title}</strong><small>{description}</small></div></a></li>)}</ol><div className="member-help"><b>Need help?</b><p>If you need assistance updating a member, please contact your system administrator.</p><button type="button">View help guide <span aria-hidden="true">↗</span></button></div></aside>
    <div className="member-form-sections">
    <FormSection id="edit-personal-information" title={<> Personal information </>} icon={<User size={19} />}><div className="member-section-grid">
    <RadioButtonGroup className="member-affiliation-options" legendText="Member affiliation" name="edit_member_affiliation" orientation="horizontal" valueSelected={affiliation} onChange={(value) => setAffiliation(String(value))}>
      <RadioButton id="edit-affiliation-group" labelText="Group" value="group" />
      <RadioButton id="edit-affiliation-household" labelText="Individual" value="household" />
    </RadioButtonGroup>
    {affiliation === "group" && <Select className="member-group-selection" id="edit-member-group" labelText="Group" value={groupNumber} disabled={loadingDetails} onChange={(event) => setGroupNumber(event.target.value)} required><SelectItem value="" text={loadingDetails ? "Loading groups…" : groups.length ? "Select group" : "No active groups available"} />{groups.map((group) => <SelectItem key={group.id} value={group.group_number} text={`${group.group_name} (${group.group_number})`} />)}</Select>}
    <TextInput id="edit-member-nationality" name="nationality" labelText="Nationality" defaultValue={member.nationality ?? "Ugandan"} required />
    <TextInput id="edit-member-nin" name="national_id_number" labelText="National ID number" defaultValue={member.national_id_number ?? ""} />
    <TextInput id="edit-member-first-name" name="first_name" labelText="First name" defaultValue={member.first_name} required />
    <TextInput id="edit-member-last-name" name="last_name" labelText="Last name" defaultValue={member.last_name} required />
    <RadioButtonGroup className="member-gender-options" legendText="Sex" name="gender" orientation="horizontal" valueSelected={gender} onChange={(value) => setGender(String(value))}>
      <RadioButton id="edit-gender-female" labelText="Female" value="female" />
      <RadioButton id="edit-gender-male" labelText="Male" value="male" />
    </RadioButtonGroup>
    <TextInput id="edit-member-dob" name="date_of_birth" type="date" labelText="Date of birth" defaultValue={member.date_of_birth?.slice(0, 10)} required />
    <TextInput id="edit-member-occupation" name="occupation" labelText="Occupation" defaultValue={member.occupation ?? ""} />
    <Select id="edit-member-education" name="level_of_education" labelText="Level of education" defaultValue={member.level_of_education ?? ""}>
      <SelectItem value="" text="Select level of education" />
      <SelectItem value="Primary" text="Primary" />
      <SelectItem value="Secondary" text="Secondary" />
      <SelectItem value="Certificate" text="Certificate" />
      <SelectItem value="Diploma" text="Diploma" />
      <SelectItem value="Undergraduate" text="Undergraduate" />
      <SelectItem value="Postgraduate" text="Postgraduate" />
    </Select>
    </div></FormSection>
    <FormSection id="edit-contact-information" title={<> Contact information </>} icon={<Phone size={19} />}><div className="member-section-grid">
    <TextInput id="edit-member-phone" name="primary_phone_number" type="tel" labelText="Primary phone number" placeholder="+256 700 000 000" defaultValue={member.primary_phone_number ?? ""} />
    <TextInput id="edit-member-alt-phone" name="alternate_phone_number" type="tel" labelText="Alternate phone number" defaultValue={member.alternate_phone_number ?? ""} />
    <TextInput id="edit-member-email" name="email" type="email" labelText="Email address" defaultValue={member.email ?? ""} />
    <Select id="edit-member-address-type" labelText="Address type" value={addressType} onChange={(event) => setAddressType(event.target.value)} required><SelectItem value="RESIDENTIAL" text="Residential" /><SelectItem value="WORK" text="Work" /><SelectItem value="POSTAL" text="Postal" /></Select>
    </div></FormSection>
    <section className="member-form-section" id="edit-location-details"><header><span><LocationIcon size={19} /></span><div><h3>Primary location</h3><small>Uganda</small></div></header><div className="member-section-grid">{levels.slice(1).map((level, index) => { const label = level === "sub_region" ? "Sub-region" : level === "subcounty" ? "Subcounty" : level[0].toUpperCase() + level.slice(1); const options = optionsFor(level); return <Select key={level} id={`edit-member-${level}`} labelText={label} value={address[level]} disabled={loadingDetails || !address[levels[index]]} onChange={(event) => updateAddress(level, event.target.value)} required={level === "sub_region"}><SelectItem value="" text={loadingDetails ? "Loading locations…" : `Select ${label.toLowerCase()}`} />{options.map((option) => <SelectItem key={option} value={option} text={option} />)}</Select>; })}</div></section>
    <FormSection id="edit-account-details" title={<> Account details </>} icon={<Security size={19} />}><div className="member-section-grid">
    <Select id="edit-member-status" name="status" labelText="Status" defaultValue={member.status}><SelectItem value="active" text="Active" /><SelectItem value="pending" text="Pending" /><SelectItem value="inactive" text="Inactive" /></Select>
    <Checkbox id="edit-member-deceased" labelText="Member is deceased" checked={deceased} onChange={(_, data) => setDeceased(data.checked)} />
    {deceased && <TextInput id="edit-member-date-of-death" name="date_of_death" type="date" labelText="Date of death" defaultValue={member.date_of_death?.slice(0, 10) ?? ""} />}
    {onEditEnrollment && <div className="member-edit-enrollment"><Button type="button" kind="tertiary" size="md" onClick={onEditEnrollment}>Edit package enrollment</Button></div>}
    </div></FormSection></div>
    <FormActions id="edit-review-confirm">{onAddDependant && <Button type="button" kind="secondary" className="member-add-dependant" renderIcon={UserFollow} onClick={onAddDependant}>Add dependant</Button>}<Button type="button" kind="secondary" onClick={onClose}>Cancel</Button><Button type="submit" renderIcon={Save} disabled={saving || loadingDetails}>{saving ? "Saving…" : "Save changes"}</Button></FormActions>
  </form></div>;
}
