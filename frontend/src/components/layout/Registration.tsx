import type { ComponentProps, ReactNode } from "react";
import { Button, ComposedModal, Form, ModalBody } from "@carbon/react";
import { Close } from "@carbon/icons-react";

const modalLayouts = {
 member: "member-registration-modal",
 entity: "member-registration-modal group-create-modal entity-create-modal",
 group: "member-registration-modal group-create-modal",
 user: "member-registration-modal user-registration-modal",
 organisation: "member-registration-modal group-create-modal organisation-create-modal",
 memberEdit: "member-registration-modal member-edit-modal",
 edit: "member-edit-modal",
};
type ModalProps = Omit<ComponentProps<typeof ComposedModal>, "children"> & { children: ReactNode; layout?: keyof typeof modalLayouts };
// Popup forms stay open when the user clicks outside them, so a stray click
// cannot throw away what they have typed. Close or Cancel still closes them.
export function RegistrationModal({ children, className = "", size = "md", layout = "member", preventCloseOnClickOutside = true, ...props }: ModalProps) {
 return <ComposedModal {...props} preventCloseOnClickOutside={preventCloseOnClickOutside} size={size} className={`${modalLayouts[layout]} ${className}`}><ModalBody>{children}</ModalBody></ComposedModal>;
}

export function RegistrationHeader({ eyebrow, title, description, onClose, busy = false }: { eyebrow: ReactNode; title: ReactNode; description: ReactNode; onClose: () => void; busy?: boolean }) {
 return <header className="member-form-header"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2><p>{description}</p></div><Button kind="ghost" hasIconOnly iconDescription="Close form" renderIcon={Close} disabled={busy} onClick={onClose} /></header>;
}

export function FormSection({ id, title, icon, children }: { id: string; title: ReactNode; icon: ReactNode; children: ReactNode }) {
 return <section className="member-form-section" id={id}><header><span>{icon}</span><h3>{title}</h3></header>{children}</section>;
}

export function FormActions({ children, id }: { children: ReactNode; id?: string }) {
 return <footer className="member-form-actions" id={id}>{children}</footer>;
}

export function FormNavigation({ steps, activeSection, onSelect, label }: { steps: string[][]; activeSection: string; onSelect: (id: string) => void; label: string }) {
 return <nav className="entity-form-nav" aria-label={label}>{steps.map(([id, title]) => <a key={id} className={activeSection === id ? "active" : ""} href={`#${id}`} onClick={() => onSelect(id)}>{title}</a>)}</nav>;
}

export function RegistrationForm({ className = "", ...props }: ComponentProps<typeof Form>) {
 return <Form {...props} className={`member-registration-form ${className}`} />;
}
