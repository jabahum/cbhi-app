import { useEffect, useState, type ReactNode } from "react";
import { ComboBox, Pagination, Search } from "@carbon/react";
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
export function TableSearch({ id, label, placeholder, value, onChange }: { id: string; label: string; placeholder?: string; value: string; onChange: (value: string) => void }) {
 return <Search className="table-search" id={id} labelText={label} placeholder={placeholder ?? label} value={value} onChange={(event) => onChange(event.target.value)} size="md" />;
}

/** Page sizes every table offers. */
export const TABLE_PAGE_SIZES = [15, 30, 50, 100];
/** Rows a table shows before the user picks another page size. */
export const DEFAULT_TABLE_PAGE_SIZE = TABLE_PAGE_SIZES[0];

/** Pager shown under a table, with the shared page-size options. */
export function TablePagination({ page, pageSize, totalItems, onChange }: { page: number; pageSize: number; totalItems: number; onChange: (page: number, pageSize: number) => void }) {
 return <Pagination className="table-pagination" page={page} pageSize={pageSize} pageSizes={TABLE_PAGE_SIZES} totalItems={totalItems} itemsPerPageText="Items per page:" backwardText="Previous page" forwardText="Next page" onChange={({ page: next, pageSize: size }) => onChange(size === pageSize ? next : 1, size)} />;
}

/** Client-side paging of a list; returns to page 1 whenever `resetKey` changes. */
export function usePagination<T>(items: T[], resetKey: unknown = "") {
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(TABLE_PAGE_SIZES[0]);
 useEffect(() => { setPage(1); }, [resetKey]);
 const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
 const current = Math.min(page, pageCount);
 const pageItems = items.slice((current - 1) * pageSize, current * pageSize);
 const pager = <TablePagination page={current} pageSize={pageSize} totalItems={items.length} onChange={(next, size) => { setPage(next); setPageSize(size); }} />;
 return { page: current, pageSize, pageItems, pager };
}

/** The value once it has stopped changing for `delay` ms, so typing in a search box sends one request. */
export function useDebouncedValue<T>(value: T, delay = 300) {
 const [settled, setSettled] = useState(value);
 useEffect(() => { const timer = setTimeout(() => setSettled(value), delay); return () => clearTimeout(timer); }, [value, delay]);
 return settled;
}

/**
 * A picker that asks the server for matches as the user types, so long lists are never loaded whole.
 * `search` returns the first matches for the text; `name` submits the chosen item's value with the form.
 */
export function SearchPicker<T extends { id: number }>({ id, label, placeholder, name, value, search, itemToString, selected, onSelect, disabled, helperText, size = "sm" }: {
 id: string; label: string; placeholder?: string; name?: string; value?: (item: T) => string;
 search: (text: string) => Promise<T[]>; itemToString: (item: T) => string; selected: T | null; onSelect: (item: T | null) => void;
 disabled?: boolean; helperText?: string; size?: "sm" | "md" | "lg";
}) {
 const [text, setText] = useState("");
 const query = useDebouncedValue(text.trim());
 const [items, setItems] = useState<T[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState("");
 useEffect(() => {
  let live = true;
  setLoading(true); setError("");
  // Once an item is chosen its label fills the box; show the first matches again rather than only that item.
  const term = selected && query === itemToString(selected) ? "" : query;
  search(term).then((found) => { if (live) setItems(found); }).catch((cause: Error) => { if (live) setError(cause.message); }).finally(() => { if (live) setLoading(false); });
  return () => { live = false; };
 }, [query]);
 const shown = selected && !items.some((item) => item.id === selected.id) ? [selected, ...items] : items;
 return <>
  <ComboBox<T> id={id} titleText={label} placeholder={placeholder ?? "Type to search"} size={size} items={shown} itemToString={(item) => item ? itemToString(item) : ""}
   selectedItem={selected} onChange={({ selectedItem }) => onSelect(selectedItem ?? null)} onInputChange={(next) => setText(next ?? "")}
   disabled={disabled} invalid={Boolean(error)} invalidText={error} helperText={loading ? "Searching…" : !shown.length ? "No matches" : helperText} />
  {name && <input type="hidden" name={name} value={selected ? (value ? value(selected) : String(selected.id)) : ""} />}
 </>;
}
