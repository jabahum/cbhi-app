import { useEffect, useState } from "react";
import { Button, InlineNotification } from "@carbon/react";
import { getPackage, type PackageDetails } from "../../api/resources";
import { PolicyCreatePanel } from "./PolicyCreatePanel";
export function PolicyEditPanel({ id, updatedBy, onClose, onUpdated }: { id: number; updatedBy: string; onClose: () => void; onUpdated: () => void }) {
 const [item, setItem] = useState<PackageDetails | null>(null);
 const [error, setError] = useState("");
 const [retry, setRetry] = useState(0);
 useEffect(() => { let cancelled = false; setError(""); getPackage(id).then((value) => { if (!cancelled) setItem(value); }).catch((cause: Error) => { if (!cancelled) setError(cause.message); }); return () => { cancelled = true; }; }, [id, retry]);
 if (error) return <><InlineNotification kind="error" title="Could not load package" subtitle={error} hideCloseButton /><Button kind="ghost" onClick={() => setRetry(retry + 1)}>Retry</Button><Button kind="secondary" onClick={onClose}>Close</Button></>;
 if (!item) return <p role="status">Loading package details…</p>;
 return <PolicyCreatePanel initial={item} createdBy={updatedBy} onClose={onClose} onCreated={onUpdated} />;
}
