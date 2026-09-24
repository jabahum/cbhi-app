import type { ReactNode } from "react";
export function ListPage({ children, className = "" }: { children: ReactNode; className?: string }) {
 return <section className={`resource-browser ${className}`}>{children}</section>;
}
export function PageHeading({ children }: { children: ReactNode }) {
 return <header className="users-heading">{children}</header>;
}
export function ListPageFooter({ children }: { children: ReactNode }) {
 return <footer>{children}</footer>;
}
