import { useState, type ReactNode } from "react";
import { Button, InlineNotification, RadioButton, RadioButtonGroup, Select, SelectItem, TextInput } from "@carbon/react";
import { Add, TrashCan, Undo, UserFollow } from "@carbon/icons-react";
import type { RelationshipTypeRecord } from "../../api/resources";
import { NationalitySelect } from "./NationalitySelect";
import { UGANDA, nationalIDLabel, normalizeNationalID, validateNationalID } from "../../validation";
import "./DependantsEditor.css";

/** A dependant captured on the form; nothing is saved until the whole form is saved. */
export type DependantDraft = { key: number; first_name: string; last_name: string; gender: string; date_of_birth: string; relationship_type: string; nationality: string; national_id_number: string };
/** A dependant already enrolled under this principal. */
export type ExistingDependant = { policyMemberID: number; name: string; number?: string; relationship?: string; gender?: string };

const today = () => new Date().toISOString().slice(0, 10);
const emptyDraft = (): Omit<DependantDraft, "key"> => ({ first_name: "", last_name: "", gender: "", date_of_birth: "", relationship_type: "", nationality: UGANDA, national_id_number: "" });
const required = (label: string): ReactNode => <>{label}<span className="required-mark" aria-hidden="true">*</span></>;
const sentenceCase = (value?: string) => value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "—";
let nextKey = 1;

/** The JSON the API expects for a new dependant. Address and group follow the principal. */
export function dependantPayload(draft: DependantDraft, household: { address: Record<string, unknown>; group_assignment?: Record<string, unknown> }) {
  return {
    first_name: draft.first_name.trim().toUpperCase(), last_name: draft.last_name.trim().toUpperCase(),
    gender: draft.gender || null, nationality: draft.nationality, date_of_birth: draft.date_of_birth,
    national_id_number: normalizeNationalID(draft.national_id_number) || null,
    status: "active", is_current: true, relationship_type: Number(draft.relationship_type),
    address: household.address, ...(household.group_assignment ? { group_assignment: household.group_assignment } : {}),
  };
}

export function DependantsEditor({ idPrefix, existing = [], removed = [], onRemovedChange, drafts, onDraftsChange, relationshipTypes, covered, loading = false, error = "", disabled = false }: {
  idPrefix: string; existing?: ExistingDependant[]; removed?: number[]; onRemovedChange?: (ids: number[]) => void;
  drafts: DependantDraft[]; onDraftsChange: (drafts: DependantDraft[]) => void; relationshipTypes: RelationshipTypeRecord[];
  /** Places the principal's premium covers; undefined when not known yet. */
  covered?: number; loading?: boolean; error?: string; disabled?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const relationshipName = (id: string) => { const type = relationshipTypes.find((item) => String(item.id) === id); return type ? type.description || type.code : "—"; };
  const used = existing.filter((item) => !removed.includes(item.policyMemberID)).length + drafts.length;
  const overLimit = covered !== undefined && used > covered;
  const full = covered !== undefined && used >= covered;
  const set = (field: keyof typeof draft, value: string) => { setDraft((current) => ({ ...current, [field]: value })); setErrors((current) => ({ ...current, [field]: "" })); };

  function addToList() {
    const problems: Record<string, string> = {};
    if (!draft.first_name.trim()) problems.first_name = "Enter the first name.";
    if (!draft.last_name.trim()) problems.last_name = "Enter the last name.";
    if (!draft.date_of_birth) problems.date_of_birth = "Enter the date of birth.";
    else if (draft.date_of_birth > today()) problems.date_of_birth = "Date of birth cannot be in the future.";
    if (!draft.relationship_type) problems.relationship_type = "Select the relationship.";
    const ninError = validateNationalID(normalizeNationalID(draft.national_id_number), draft.nationality);
    if (ninError) problems.national_id_number = ninError;
    setErrors(problems);
    if (Object.values(problems).some(Boolean)) return;
    onDraftsChange([...drafts, { ...draft, key: nextKey++ }]);
    setDraft(emptyDraft()); setAdding(false);
  }

  return <div className="dependants-editor">
    <header><UserFollow size={18} /><h4>Dependants</h4><span className={overLimit ? "dependants-count over" : "dependants-count"}>{covered === undefined ? used : `${used} of ${covered} covered`}</span></header>
    <p className="dependants-editor-help">Dependants are saved together with this member when you save the form. Cancel discards them.</p>
    {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Could not load dependants" subtitle={error} />}
    {overLimit && <InlineNotification kind="warning" lowContrast hideCloseButton title="More dependants than the premium covers" subtitle={`The premium covers ${covered} dependant${covered === 1 ? "" : "s"}. Remove ${used - covered!} or increase the number covered.`} />}
    {loading ? <p className="dependants-editor-empty">Loading dependants…</p> : existing.length + drafts.length === 0 ? <p className="dependants-editor-empty">No dependants added.</p> : <div className="dependants-table-wrap"><table>
      <thead><tr><th>Name</th><th>Relationship</th><th>Sex</th><th><span className="cds--visually-hidden">Action</span></th></tr></thead>
      <tbody>
        {existing.map((item) => { const isRemoved = removed.includes(item.policyMemberID); return <tr key={`existing-${item.policyMemberID}`} className={isRemoved ? "is-removed" : ""}>
          <td><strong>{item.name}</strong><small>{isRemoved ? "Will be removed when you save" : item.number || "Number pending"}</small></td><td>{item.relationship || "—"}</td><td>{sentenceCase(item.gender)}</td>
          <td>{onRemovedChange && (isRemoved
            ? <Button kind="ghost" size="sm" type="button" renderIcon={Undo} disabled={disabled} onClick={() => onRemovedChange(removed.filter((id) => id !== item.policyMemberID))}>Keep</Button>
            : <Button kind="danger--ghost" size="sm" type="button" renderIcon={TrashCan} disabled={disabled} onClick={() => onRemovedChange([...removed, item.policyMemberID])}>Remove</Button>)}</td>
        </tr>; })}
        {drafts.map((item) => <tr key={`draft-${item.key}`}>
          <td><strong>{item.first_name.toUpperCase()} {item.last_name.toUpperCase()}</strong><small>New · saved with this member</small></td><td>{relationshipName(item.relationship_type)}</td><td>{sentenceCase(item.gender)}</td>
          <td><Button kind="danger--ghost" size="sm" type="button" renderIcon={TrashCan} disabled={disabled} onClick={() => onDraftsChange(drafts.filter((other) => other.key !== item.key))}>Remove</Button></td>
        </tr>)}
      </tbody></table></div>}
    {adding
      // Not a nested form: Enter must not submit the member form, and these inputs have no names so they stay out of it.
      ? <div className="dependant-draft" role="group" aria-label="New dependant" onKeyDown={(event) => { if (event.key === "Enter" && (event.target as HTMLElement).tagName !== "BUTTON") { event.preventDefault(); addToList(); } }}>
        <div className="member-section-grid">
          <TextInput size="sm" id={`${idPrefix}-dependant-first-name`} labelText={required("First name")} value={draft.first_name} invalid={Boolean(errors.first_name)} invalidText={errors.first_name} onChange={(event) => set("first_name", event.target.value)} />
          <TextInput size="sm" id={`${idPrefix}-dependant-last-name`} labelText={required("Last name")} value={draft.last_name} invalid={Boolean(errors.last_name)} invalidText={errors.last_name} onChange={(event) => set("last_name", event.target.value)} />
          <RadioButtonGroup className="member-gender-options" legendText="Sex" name={`${idPrefix}-dependant-gender`} orientation="horizontal" valueSelected={draft.gender} onChange={(value) => set("gender", String(value))}>
            <RadioButton id={`${idPrefix}-dependant-gender-female`} labelText="Female" value="female" />
            <RadioButton id={`${idPrefix}-dependant-gender-male`} labelText="Male" value="male" />
          </RadioButtonGroup>
          <TextInput size="sm" id={`${idPrefix}-dependant-dob`} type="date" labelText={required("Date of birth")} max={today()} value={draft.date_of_birth} invalid={Boolean(errors.date_of_birth)} invalidText={errors.date_of_birth} onChange={(event) => set("date_of_birth", event.target.value)} />
          <Select size="sm" id={`${idPrefix}-dependant-relationship`} labelText={required("Relationship to principal")} value={draft.relationship_type} invalid={Boolean(errors.relationship_type)} invalidText={errors.relationship_type} onChange={(event) => set("relationship_type", event.target.value)}>
            <SelectItem value="" text="Select relationship" />{relationshipTypes.map((item) => <SelectItem key={item.id} value={String(item.id)} text={`${item.code} — ${item.description}`} />)}
          </Select>
          <NationalitySelect id={`${idPrefix}-dependant-nationality`} value={draft.nationality} onChange={(value) => set("nationality", value)} />
          <TextInput size="sm" id={`${idPrefix}-dependant-nin`} labelText={nationalIDLabel(draft.nationality)} maxLength={20} value={draft.national_id_number} invalid={Boolean(errors.national_id_number)} invalidText={errors.national_id_number} onChange={(event) => set("national_id_number", event.target.value.toUpperCase())} />
        </div>
        <div className="dependant-draft-actions"><Button kind="secondary" size="sm" type="button" onClick={() => { setAdding(false); setDraft(emptyDraft()); setErrors({}); }}>Cancel</Button><Button kind="primary" size="sm" type="button" renderIcon={Add} onClick={addToList}>Add to list</Button></div>
      </div>
      : <Button className="dependants-add" kind="tertiary" size="sm" type="button" renderIcon={Add} disabled={disabled || loading || full} onClick={() => setAdding(true)}>{!full ? "Add dependant" : covered === 0 ? "The premium covers no dependants" : `All ${covered} covered places are used`}</Button>}
  </div>;
}
