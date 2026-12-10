import { FormEvent, useEffect, useState } from "react";
import { Button, Checkbox, InlineNotification, Select, SelectItem, TextInput } from "@carbon/react";
import { SearchPicker } from "../layout/ListPage";
import { Close, Group } from "@carbon/icons-react";
import { FormActions, useGuardedClose } from "../layout/Registration";
import { assignGroupMember, groupLabel, searchActiveGroups } from "../../api/resources";
import type { GroupRecord, MemberRecord } from "../../api/resources";

const today = new Date().toISOString().slice(0, 10);

export function GroupMemberAssignPanel({ member, createdBy, onClose, onAssigned }: { member: MemberRecord; createdBy: string; onClose: () => void; onAssigned: () => void }) {
  const guardClose = useGuardedClose();
  const [group, setGroup] = useState<GroupRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState(true);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!group) { setError("Select a group."); return; }
    setSaving(true);
    const data = new FormData(event.currentTarget); const value = (key: string) => String(data.get(key) ?? "").trim();
    const joinDate = value("join_date"); const exitDate = value("exit_date");
    if (exitDate && exitDate < joinDate) { setError("Exit date cannot precede join date."); setSaving(false); return; }
    try {
      await assignGroupMember({ group_number: value("group_number"), member_id: member.id, member_number: member.number || "", member_role: value("member_role") || null, membership_number: value("membership_number") || null, join_date: joinDate, exit_date: exitDate || null, is_current: current, created_by: createdBy });
      onAssigned();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not assign member to group."); }
    finally { setSaving(false); }
  }

  return <div className="group-create-panel"><header><div><p className="eyebrow">Group membership</p><h2>Assign member to group</h2></div><Button kind="ghost" hasIconOnly iconDescription="Close form" renderIcon={Close} onClick={onClose} /></header><p>Assign <strong>{member.first_name} {member.last_name}</strong> to an active group.</p>{error && <InlineNotification kind="error" lowContrast title="Could not assign group" subtitle={error} onClose={() => setError("")} />}<form onSubmit={submit}>
    <SearchPicker<GroupRecord> id="assignment-group" name="group_number" value={(item) => item.group_number} label="Group" placeholder="Search active groups by name or number" search={searchActiveGroups} itemToString={groupLabel} selected={group} onSelect={setGroup} size="md" />
    <Select id="assignment-member-role" name="member_role" labelText="Member role" defaultValue="member"><SelectItem value="member" text="Member" /><SelectItem value="leader" text="Group leader" /><SelectItem value="secretary" text="Secretary" /><SelectItem value="treasurer" text="Treasurer" /></Select>
    <TextInput id="assignment-membership-number" name="membership_number" labelText="Group membership number" />
    <TextInput id="assignment-join-date" name="join_date" type="date" labelText="Join date" defaultValue={today} required />
    <TextInput id="assignment-exit-date" name="exit_date" type="date" labelText="Exit date" />
    <Checkbox id="assignment-current" labelText="Current group membership" checked={current} onChange={(_, data) => setCurrent(data.checked)} />
    <FormActions><Button type="button" kind="secondary" disabled={saving} onClick={guardClose(onClose)}>Cancel</Button><Button type="submit" renderIcon={Group} disabled={saving || !group}>{saving ? "Assigning…" : "Assign to group"}</Button></FormActions>
  </form></div>;
}
