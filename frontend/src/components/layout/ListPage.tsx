import type { ReactNode } from "react";
import { Search } from "@carbon/react";
export function ListPage({ children, className = "" }: { children: ReactNode; className?: string }) {
 return <section className={`resource-browser ${className}`}>{children}</section>;
}
export function PageHeading({ children }: { children: ReactNode }) {
 return <header className="users-heading">{children}</header>;
}
export function ListPageFooter({ children }: { children: ReactNode }) {
 return <footer>{children}</footer>;
}
/** Search box shown in a list page's heading actions, next to its filter. */
export function TableSearch({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
 return <Search className="table-search" id={id} labelText={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} size="md" />;
}
