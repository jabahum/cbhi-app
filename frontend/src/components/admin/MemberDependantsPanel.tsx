import { useEffect, useState } from "react";
import { InlineLoading } from "@carbon/react";
import { UserFollow } from "@carbon/icons-react";
import { listMemberDependants, type MemberRecord } from "../../api/resources";

export function MemberDependantsPanel({ memberID }: { memberID: number }) {
  const [dependants, setDependants] = useState<MemberRecord[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { setLoading(true); setError(""); listMemberDependants(memberID).then(setDependants).catch((cause: Error) => setError(cause.message)).finally(() => setLoading(false)); }, [memberID]);
  const sentenceCase = (value: string) => value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "Not specified";
  return <section className="member-dependants"><header><UserFollow size={18} /><h3>Dependants</h3><span>{dependants.length}</span></header>{loading ? <InlineLoading description="Loading dependants…" /> : error ? <p className="dependants-error">{error}</p> : dependants.length ? <div className="dependants-table-wrap"><table><thead><tr><th>Member</th><th>Relationship</th><th>Sex</th></tr></thead><tbody>{dependants.map((dependant) => <tr key={dependant.id}><td><strong>{dependant.first_name} {dependant.last_name}</strong><small>{dependant.number || "Number pending"}</small></td><td>{dependant.relationship_to_principal || "Not specified"}</td><td>{dependant.gender ? sentenceCase(dependant.gender) : "—"}</td></tr>)}</tbody></table></div> : <p>No dependants linked to this member.</p>}</section>;
}
