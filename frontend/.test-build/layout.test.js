import React, { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Button, Checkbox, ComposedModal, DataTableSkeleton, Form, FormGroup, InlineLoading, InlineNotification, ModalBody, MultiSelect, OverflowMenu, OverflowMenuItem, Pagination, PasswordInput, RadioButton, RadioButtonGroup, Search, Select, SelectItem, Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, TextArea, TextInput } from "@carbon/react";
import { Add, ArrowLeft, ArrowRight, ChartLine, Checkmark, Close, Code, Dashboard, Download, Edit, Email, Filter, Folder, Gift, Group, Hospital, Identification, Information, Location, Locked, OverflowMenuVertical, Password, Phone, Plan, Renew, Save, Search as Search$1, Security, Settings, TrashCan, Umbrella, User, UserFollow, UserMultiple, UserRole, View } from "@carbon/icons-react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { createPortal } from "react-dom";
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
//#region src/components/layout/Registration.tsx
var modalLayouts = {
	member: "member-registration-modal",
	entity: "member-registration-modal group-create-modal entity-create-modal",
	group: "member-registration-modal group-create-modal",
	user: "member-registration-modal user-registration-modal",
	organisation: "member-registration-modal group-create-modal organisation-create-modal",
	memberEdit: "member-registration-modal member-edit-modal",
	edit: "member-edit-modal"
};
function RegistrationModal({ children, className = "", size = "md", layout = "member", ...props }) {
	return /* @__PURE__ */ jsx(ComposedModal, {
		...props,
		size,
		className: `${modalLayouts[layout]} ${className}`,
		children: /* @__PURE__ */ jsx(ModalBody, { children })
	});
}
function RegistrationHeader({ eyebrow, title, description, onClose, busy = false }) {
	return /* @__PURE__ */ jsxs("header", {
		className: "member-form-header",
		children: [/* @__PURE__ */ jsxs("div", { children: [
			/* @__PURE__ */ jsx("p", {
				className: "eyebrow",
				children: eyebrow
			}),
			/* @__PURE__ */ jsx("h2", { children: title }),
			/* @__PURE__ */ jsx("p", { children: description })
		] }), /* @__PURE__ */ jsx(Button, {
			kind: "ghost",
			hasIconOnly: true,
			iconDescription: "Close form",
			renderIcon: Close,
			disabled: busy,
			onClick: onClose
		})]
	});
}
function FormSection({ id, title, icon, children }) {
	return /* @__PURE__ */ jsxs("section", {
		className: "member-form-section",
		id,
		children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("span", { children: icon }), /* @__PURE__ */ jsx("h3", { children: title })] }), children]
	});
}
function FormActions({ children, id }) {
	return /* @__PURE__ */ jsx("footer", {
		className: "member-form-actions",
		id,
		children
	});
}
function FormNavigation({ steps, activeSection, onSelect, label }) {
	return /* @__PURE__ */ jsx("nav", {
		className: "entity-form-nav",
		"aria-label": label,
		children: steps.map(([id, title]) => /* @__PURE__ */ jsx("a", {
			className: activeSection === id ? "active" : "",
			href: `#${id}`,
			onClick: () => onSelect(id),
			children: title
		}, id))
	});
}
function RegistrationForm({ className = "", ...props }) {
	return /* @__PURE__ */ jsx(Form, {
		...props,
		className: `member-registration-form ${className}`
	});
}
//#endregion
//#region src/components/layout/ListPage.tsx
function ListPage({ children, className = "" }) {
	return /* @__PURE__ */ jsx("section", {
		className: `resource-browser ${className}`,
		children
	});
}
function PageHeading({ children }) {
	return /* @__PURE__ */ jsx("header", {
		className: "users-heading",
		children
	});
}
function ListPageFooter({ children }) {
	return /* @__PURE__ */ jsx("footer", { children });
}
//#endregion
//#region src/api/client.ts
var redirectingToLogin = false;
function clearAuthSession() {
	for (const storage of [localStorage, sessionStorage]) {
		storage.removeItem("cbhi_access_token");
		storage.removeItem("cbhi_user");
		storage.removeItem("cbhi_token_expires_at");
	}
}
function returnToLogin() {
	if (redirectingToLogin) return;
	redirectingToLogin = true;
	clearAuthSession();
	window.location.replace("/");
}
async function requestJSON(path, init) {
	const accessToken = localStorage.getItem("cbhi_access_token") ?? sessionStorage.getItem("cbhi_access_token");
	const response = await fetch(path, {
		...init,
		headers: {
			Accept: "application/json",
			...accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
			...init?.headers
		}
	});
	if (response.status === 401 && accessToken && path !== "/api/v1/auth/login") {
		returnToLogin();
		throw new Error("Your session has expired. Please sign in again.");
	}
	if (!response.ok) {
		const payload = await response.json().catch(() => null);
		throw new Error(payload?.error ?? `API returned ${response.status}`);
	}
	return {
		data: await response.json(),
		status: response.status
	};
}
async function getJSON(path, init) {
	return (await requestJSON(path, init)).data;
}
//#endregion
//#region src/api/administrativeCosts.ts
function listAdministrativeCosts() {
	return getJSON("/api/v1/administrative-costs");
}
function saveAdministrativeCost(month, amount) {
	return getJSON("/api/v1/administrative-costs", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			month,
			amount
		})
	});
}
//#endregion
//#region src/components/admin/AdministrativeCosts.tsx
var currentMonth = () => {
	const date = /* @__PURE__ */ new Date();
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
var formatMonth = (month) => (/* @__PURE__ */ new Date(`${month}-01T12:00:00`)).toLocaleDateString("en-UG", {
	month: "long",
	year: "numeric"
});
var currency = (amount) => amount.toLocaleString("en-UG", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2
});
function AdministrativeCosts({ searchQuery = "" }) {
	const [month, setMonth] = useState(currentMonth);
	const [amount, setAmount] = useState("");
	const [costs, setCosts] = useState([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	function load() {
		setLoading(true);
		setError("");
		listAdministrativeCosts().then(setCosts).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}
	useEffect(load, []);
	async function submit(event) {
		event.preventDefault();
		setError("");
		setNotice("");
		if (!event.currentTarget.reportValidity()) return;
		setSaving(true);
		try {
			const saved = await saveAdministrativeCost(month, Number(amount));
			setCosts((current) => [...current.filter((cost) => cost.id !== saved.id), saved].sort((a, b) => b.month.localeCompare(a.month) || a.organisation_name.localeCompare(b.organisation_name)));
			setNotice(`Administrative costs for ${formatMonth(saved.month)} saved for ${saved.organisation_name}.`);
			setAmount("");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not save administrative cost.");
		} finally {
			setSaving(false);
		}
	}
	const visible = costs.filter((cost) => `${formatMonth(cost.month)} ${cost.organisation_name} ${cost.amount}`.toLowerCase().includes(searchQuery.toLowerCase()));
	return /* @__PURE__ */ jsxs(ListPage, {
		className: "administrative-costs-page",
		children: [
			/* @__PURE__ */ jsx(PageHeading, { children: /* @__PURE__ */ jsxs("div", { children: [
				/* @__PURE__ */ jsx("p", {
					className: "eyebrow",
					children: "Financial records"
				}),
				/* @__PURE__ */ jsx("h1", { children: "Administrative costs" }),
				/* @__PURE__ */ jsx("p", { children: "Record the amount spent on administration each month." })
			] }) }),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				title: "Administrative costs need attention",
				subtitle: error,
				lowContrast: true,
				onClose: () => setError("")
			}),
			notice && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "success",
				title: "Costs saved",
				subtitle: notice,
				lowContrast: true,
				onClose: () => setNotice("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				onSubmit: submit,
				className: "administrative-cost-form",
				children: [/* @__PURE__ */ jsx(FormSection, {
					id: "administrative-cost-form-section",
					title: "Monthly administrative costs",
					icon: /* @__PURE__ */ jsx(ChartLine, { size: 19 }),
					children: /* @__PURE__ */ jsxs("div", {
						className: "member-section-grid administrative-cost-fields",
						children: [/* @__PURE__ */ jsx(TextInput, {
							size: "sm",
							id: "administrative-cost-month",
							name: "month",
							type: "month",
							labelText: "Month",
							value: month,
							max: currentMonth(),
							min: "0001-01",
							onChange: (event) => setMonth(event.target.value),
							required: true,
							disabled: saving
						}), /* @__PURE__ */ jsx(TextInput, {
							size: "sm",
							id: "administrative-cost-amount",
							name: "amount",
							type: "number",
							labelText: "Amount spent (UGX)",
							value: amount,
							min: 0,
							max: 999999999999.99,
							step: "0.01",
							onChange: (event) => setAmount(event.target.value),
							required: true,
							disabled: saving
						})]
					})
				}), /* @__PURE__ */ jsx(FormActions, { children: /* @__PURE__ */ jsx(Button, {
					size: "sm",
					type: "submit",
					renderIcon: Save,
					disabled: saving,
					children: saving ? "Saving…" : "Save costs"
				}) })]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "administrative-cost-history",
				"aria-labelledby": "administrative-cost-history-title",
				"aria-busy": loading,
				children: [/* @__PURE__ */ jsx("h2", {
					id: "administrative-cost-history-title",
					children: "Saved monthly costs"
				}), loading ? /* @__PURE__ */ jsx("p", {
					role: "status",
					children: "Loading administrative costs…"
				}) : /* @__PURE__ */ jsxs(Fragment, { children: [
					/* @__PURE__ */ jsx(TableContainer, {
						className: "administrative-cost-table",
						children: /* @__PURE__ */ jsxs(Table, {
							size: "sm",
							"aria-label": "Saved monthly administrative costs",
							children: [/* @__PURE__ */ jsx(TableHead, { children: /* @__PURE__ */ jsxs(TableRow, { children: [
								/* @__PURE__ */ jsx(TableHeader, { children: "Month" }),
								/* @__PURE__ */ jsx(TableHeader, { children: "Organisation" }),
								/* @__PURE__ */ jsx(TableHeader, { children: "Amount spent (UGX)" })
							] }) }), /* @__PURE__ */ jsx(TableBody, { children: visible.map((cost) => /* @__PURE__ */ jsxs(TableRow, { children: [
								/* @__PURE__ */ jsx(TableCell, { children: formatMonth(cost.month) }),
								/* @__PURE__ */ jsx(TableCell, { children: cost.organisation_name }),
								/* @__PURE__ */ jsx(TableCell, { children: currency(cost.amount) })
							] }, cost.id)) })]
						})
					}),
					!visible.length && /* @__PURE__ */ jsx("p", { children: "No administrative costs found." }),
					error && /* @__PURE__ */ jsx(Button, {
						size: "sm",
						kind: "ghost",
						onClick: load,
						children: "Reload records"
					})
				] })]
			})
		]
	});
}
//#endregion
//#region src/components/admin/GroupMembershipFields.tsx
var fields = [
	["total_members", "Total group members"],
	["male_members", "Male members"],
	["female_members", "Female members"]
];
function readGroupMembershipCounts(data) {
	const values = Object.fromEntries(fields.map(([key]) => [key, String(data.get(key) ?? "").trim() === "" ? null : Number(data.get(key))]));
	if (fields.some(([key]) => key === "total_members" && values[key] === null || values[key] !== null && (!Number.isInteger(values[key]) || values[key] < 0 || values[key] > 2147483647))) throw new Error("Enter a non-negative whole number for each membership count.");
	if (values.male_members === null !== (values.female_members === null)) throw new Error("Enter both male and female counts, or leave both blank when unavailable.");
	if (values.male_members !== null && values.total_members !== values.male_members + values.female_members) throw new Error("Gender counts must add up to total group members.");
	return values;
}
function GroupMembershipFields({ id, counts = {} }) {
	const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, counts[key]?.toString() ?? ""])));
	const complete = fields.every(([key]) => values[key] !== "");
	const genderTotal = Number(values.male_members) + Number(values.female_members);
	const mismatch = complete && Number(values.total_members) !== genderTotal;
	return /* @__PURE__ */ jsx(FormSection, {
		id,
		title: "Group membership",
		icon: /* @__PURE__ */ jsx(Group, { size: 19 }),
		children: /* @__PURE__ */ jsx("div", {
			className: "member-section-grid group-membership-grid",
			children: fields.map(([key, label]) => /* @__PURE__ */ jsx(TextInput, {
				id: `${id}-${key}`,
				name: key,
				labelText: label,
				type: "number",
				min: 0,
				max: 2147483647,
				step: 1,
				required: key === "total_members" || (key === "male_members" ? values.female_members !== "" : values.male_members !== ""),
				size: "sm",
				value: values[key],
				onChange: (event) => setValues((current) => ({
					...current,
					[key]: event.target.value
				})),
				invalid: key === "total_members" && mismatch,
				invalidText: `Gender counts currently add up to ${genderTotal}.`
			}, key))
		})
	});
}
//#endregion
//#region src/api/groups.ts
function listActiveGroupTypes() {
	return getJSON("/api/v1/group-types?status=active");
}
function registerGroup(payload) {
	return getJSON("/api/v1/groups", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function updateGroup(id, payload) {
	return getJSON(`/api/v1/groups/${id}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
//#endregion
//#region src/api/locations.ts
function listLocationPage(page = 1, pageSize = 25, search = "") {
	const query = new URLSearchParams({
		page: String(page),
		page_size: String(pageSize)
	});
	if (search) query.set("search", search);
	return getJSON(`/api/v1/locations?${query}`);
}
var locationCache = null;
function parseCSVRow(row) {
	const fields = [];
	let field = "";
	let quoted = false;
	for (let index = 0; index < row.length; index += 1) {
		const character = row[index];
		if (character === "\"") {
			if (quoted && row[index + 1] === "\"") {
				field += "\"";
				index += 1;
			} else quoted = !quoted;
		} else if (character === "," && !quoted) {
			fields.push(field);
			field = "";
		} else field += character;
	}
	fields.push(field);
	return fields;
}
function parseLocationsCSV(csv) {
	const lines = csv.split(/\r?\n/);
	const headers = parseCSVRow(lines.shift() ?? "");
	const column = Object.fromEntries(headers.map((header, index) => [header.trim(), index]));
	const read = (values, name) => values[column[name]]?.trim() ?? "";
	return lines.filter(Boolean).map((line) => {
		const values = parseCSVRow(line);
		const country = read(values, "country");
		return {
			id: Number(read(values, "id")),
			uuid: read(values, "uuid"),
			code: read(values, "code"),
			country: country.toUpperCase() === "UGANDA" ? "Uganda" : country,
			sub_region: read(values, "sub_region") || void 0,
			district: read(values, "district") || void 0,
			county: read(values, "county") || void 0,
			subcounty: read(values, "subcounty") || void 0,
			division: read(values, "division") || void 0,
			parish: read(values, "parish") || void 0,
			village: read(values, "village") || void 0
		};
	});
}
function listLocations() {
	if (!locationCache) locationCache = fetch("/data/location.csv", { cache: "force-cache" }).then((response) => {
		if (!response.ok) throw new Error(`Could not load location data (${response.status}).`);
		return response.text();
	}).then(parseLocationsCSV).catch((error) => {
		locationCache = null;
		throw error;
	});
	return locationCache;
}
//#endregion
//#region src/components/admin/GroupCreatePanel.tsx
var levels$3 = [
	"country",
	"sub_region",
	"district",
	"county",
	"subcounty",
	"parish",
	"village"
];
var emptyAddress$2 = () => ({
	...Object.fromEntries(levels$3.map((level) => [level, ""])),
	country: "Uganda"
});
function GroupCreatePanel({ createdBy, onClose, onCreated }) {
	const [groupTypes, setGroupTypes] = useState([]);
	const [loadingTypes, setLoadingTypes] = useState(true);
	const [locations, setLocations] = useState([]);
	const [loadingLocations, setLoadingLocations] = useState(true);
	const [address, setAddress] = useState(emptyAddress$2);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");
	const [activeSection, setActiveSection] = useState("group-information");
	useEffect(() => {
		listActiveGroupTypes().then(setGroupTypes).catch((cause) => setError(cause.message)).finally(() => setLoadingTypes(false));
		listLocations().then(setLocations).catch((cause) => setError(cause.message)).finally(() => setLoadingLocations(false));
	}, []);
	function optionsFor(level) {
		const position = levels$3.indexOf(level);
		const parents = levels$3.slice(0, position);
		if (parents.some((parent) => !address[parent])) return [];
		return [...new Set(locations.filter((location) => parents.every((parent) => location[parent] === address[parent])).map((location) => location[level]).filter((value) => Boolean(value)))].sort();
	}
	function updateAddress(level, value) {
		const position = levels$3.indexOf(level);
		setAddress((current) => ({
			...current,
			...Object.fromEntries(levels$3.slice(position + 1).map((child) => [child, ""])),
			[level]: value
		}));
	}
	async function submit(event) {
		event.preventDefault();
		setError("");
		const form = event.currentTarget;
		const data = new FormData(form);
		const value = (name) => String(data.get(name) ?? "").trim();
		setSubmitting(true);
		try {
			await registerGroup({
				...readGroupMembershipCounts(data),
				group_number: value("group_number"),
				group_name: value("group_name"),
				group_type: value("group_type"),
				registration_date: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
				registration_number: value("registration_number") || null,
				phone_number: value("phone_number") || null,
				email: value("email") || null,
				status: "active",
				created_by: createdBy,
				is_current: true,
				address: {
					...Object.fromEntries(levels$3.map((level) => [level, address[level] || null])),
					is_primary: true,
					status: "active",
					effective_start_date: (/* @__PURE__ */ new Date()).toISOString()
				},
				members: []
			});
			onCreated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Group registration failed.");
		} finally {
			setSubmitting(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel group-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " Group management " }),
				title: /* @__PURE__ */ jsx(Fragment, { children: " Register community group " }),
				description: /* @__PURE__ */ jsx(Fragment, { children: " Capture the group details, contact information, and primary location in one transaction. " }),
				onClose
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not register group",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " group-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsxs("aside", {
						className: "member-step-rail",
						"aria-label": "Group registration sections",
						children: [/* @__PURE__ */ jsx("ol", { children: [
							[
								"group-information",
								"Group information",
								"Registration and classification"
							],
							[
								"new-group-membership",
								"Group membership",
								"Total members and gender counts"
							],
							[
								"group-contact",
								"Contact information",
								"Phone and email details"
							],
							[
								"group-location",
								"Location details",
								"Group's primary location"
							],
							[
								"group-review",
								"Review and confirm",
								"Verify and submit"
							]
						].map(([id, title, description], index) => /* @__PURE__ */ jsx("li", {
							className: activeSection === id ? "active" : "",
							children: /* @__PURE__ */ jsxs("a", {
								href: `#${id}`,
								onClick: () => setActiveSection(id),
								children: [/* @__PURE__ */ jsx("span", { children: index + 1 }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: title }), /* @__PURE__ */ jsx("small", { children: description })] })]
							})
						}, id)) }), /* @__PURE__ */ jsxs("div", {
							className: "member-help",
							children: [
								/* @__PURE__ */ jsx("b", { children: "Need help?" }),
								/* @__PURE__ */ jsx("p", { children: "Contact your system administrator if you need assistance registering a group." }),
								/* @__PURE__ */ jsxs("button", {
									type: "button",
									children: ["View help guide ", /* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "↗"
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							/* @__PURE__ */ jsx(FormSection, {
								id: "group-information",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Group information " }),
								icon: /* @__PURE__ */ jsx(Group, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "panel-group-number",
											name: "group_number",
											labelText: "Group number",
											placeholder: "GRP-000124",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "panel-group-name",
											name: "group_name",
											labelText: "Group name",
											placeholder: "Bukoto Traders Association",
											required: true
										}),
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "panel-group-type",
											name: "group_type",
											labelText: "Group type",
											disabled: loadingTypes,
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingTypes ? "Loading types…" : "Select group type"
											}), groupTypes.map((type) => /* @__PURE__ */ jsx(SelectItem, {
												value: type.type_name,
												text: type.type_name
											}, type.id))]
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "panel-registration-number",
											name: "registration_number",
											labelText: "Registration number"
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(GroupMembershipFields, { id: "new-group-membership" }),
							/* @__PURE__ */ jsx(FormSection, {
								id: "group-contact",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Contact information " }),
								icon: /* @__PURE__ */ jsx(Phone, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "panel-group-phone",
										name: "phone_number",
										type: "tel",
										labelText: "Phone number",
										placeholder: "+256 700 000 000"
									}), /* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "panel-group-email",
										name: "email",
										type: "email",
										labelText: "Email address"
									})]
								})
							}),
							/* @__PURE__ */ jsxs("section", {
								className: "member-form-section",
								id: "group-location",
								children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("span", { children: /* @__PURE__ */ jsx(Location, { size: 19 }) }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", { children: "Primary location" }), /* @__PURE__ */ jsx("small", { children: "Uganda" })] })] }), /* @__PURE__ */ jsx(FormGroup, {
									className: "member-section-grid",
									legendText: "",
									children: levels$3.slice(1).map((level, index) => {
										const options = optionsFor(level);
										const label = level === "sub_region" ? "Sub-region" : level === "subcounty" ? "Subcounty" : level[0].toUpperCase() + level.slice(1);
										return /* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: `panel-${level}`,
											labelText: label,
											value: address[level],
											disabled: loadingLocations || !address[levels$3[index]],
											onChange: (event) => updateAddress(level, event.target.value),
											required: level === "sub_region",
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingLocations ? "Loading locations…" : `Select ${label.toLowerCase()}`
											}), options.map((option) => /* @__PURE__ */ jsx(SelectItem, {
												value: option,
												text: option
											}, option))]
										}, level);
									})
								})]
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, {
						id: "group-review",
						children: [/* @__PURE__ */ jsx(Button, {
							type: "button",
							kind: "secondary",
							onClick: onClose,
							children: "Cancel"
						}), /* @__PURE__ */ jsx(Button, {
							type: "submit",
							renderIcon: ArrowRight,
							disabled: submitting || loadingTypes || loadingLocations,
							children: submitting ? "Registering…" : "Save and continue"
						})]
					})
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/GroupEditPanel.tsx
function GroupEditPanel({ group, updatedBy, onClose, onUpdated }) {
	const [types, setTypes] = useState([]);
	const [error, setError] = useState("");
	const [saving, setSaving] = useState(false);
	const [selectedType, setSelectedType] = useState("");
	const [activeSection, setActiveSection] = useState("edit-group-information");
	useEffect(() => {
		listActiveGroupTypes().then((items) => {
			setTypes(items);
			setSelectedType(items.find((item) => item.id === group.group_type_id)?.type_name ?? "");
		}).catch((cause) => setError(cause.message));
	}, [group.group_type_id]);
	async function submit(event) {
		event.preventDefault();
		setError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		try {
			await updateGroup(group.id, {
				...readGroupMembershipCounts(data),
				group_number: value("group_number"),
				group_name: value("group_name"),
				group_type: value("group_type"),
				registration_date: value("registration_date") || null,
				registration_number: value("registration_number") || null,
				phone_number: value("phone_number") || null,
				email: value("email") || null,
				status: value("status"),
				is_current: true,
				updated_by: updatedBy
			});
			onUpdated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Group update failed.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel group-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " Group management " }),
				title: /* @__PURE__ */ jsx(Fragment, { children: " Edit community group " }),
				description: /* @__PURE__ */ jsxs(Fragment, { children: [
					" Update registration, contact, and account information for ",
					group.group_name,
					". "
				] }),
				onClose
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not update group",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " group-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsxs("aside", {
						className: "member-step-rail",
						"aria-label": "Group edit sections",
						children: [/* @__PURE__ */ jsx("ol", { children: [
							[
								"edit-group-information",
								"Group information",
								"Registration and classification"
							],
							[
								"edit-group-membership",
								"Group membership",
								"Total members and gender counts"
							],
							[
								"edit-group-contact",
								"Contact information",
								"Phone and email details"
							],
							[
								"edit-group-account",
								"Status and review",
								"Verify and save changes"
							]
						].map(([id, title, description], index) => /* @__PURE__ */ jsx("li", {
							className: activeSection === id ? "active" : "",
							children: /* @__PURE__ */ jsxs("a", {
								href: `#${id}`,
								onClick: () => setActiveSection(id),
								children: [/* @__PURE__ */ jsx("span", { children: index + 1 }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: title }), /* @__PURE__ */ jsx("small", { children: description })] })]
							})
						}, id)) }), /* @__PURE__ */ jsxs("div", {
							className: "member-help",
							children: [
								/* @__PURE__ */ jsx("b", { children: "Need help?" }),
								/* @__PURE__ */ jsx("p", { children: "Contact your system administrator if you need assistance updating this group." }),
								/* @__PURE__ */ jsxs("button", {
									type: "button",
									children: ["View help guide ", /* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "↗"
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-group-information",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Group information " }),
								icon: /* @__PURE__ */ jsx(Group, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-group-number",
											name: "group_number",
											labelText: "Group number",
											defaultValue: group.group_number,
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-group-name",
											name: "group_name",
											labelText: "Group name",
											defaultValue: group.group_name,
											required: true
										}),
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "edit-group-type",
											name: "group_type",
											labelText: "Group type",
											value: selectedType,
											onChange: (event) => setSelectedType(event.target.value),
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: "Select group type"
											}), types.map((type) => /* @__PURE__ */ jsx(SelectItem, {
												value: type.type_name,
												text: type.type_name
											}, type.id))]
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-registration-number",
											name: "registration_number",
											labelText: "Registration number",
											defaultValue: group.registration_number ?? ""
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-registration-date",
											name: "registration_date",
											type: "date",
											labelText: "Registration date",
											defaultValue: group.registration_date?.slice(0, 10) ?? ""
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(GroupMembershipFields, {
								id: "edit-group-membership",
								counts: group
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-group-contact",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Contact information " }),
								icon: /* @__PURE__ */ jsx(Phone, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "edit-group-phone",
										name: "phone_number",
										type: "tel",
										labelText: "Phone number",
										defaultValue: group.phone_number ?? ""
									}), /* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "edit-group-email",
										name: "email",
										type: "email",
										labelText: "Email address",
										defaultValue: group.email ?? ""
									})]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-group-account",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Account status " }),
								icon: /* @__PURE__ */ jsx(Settings, { size: 19 }),
								children: /* @__PURE__ */ jsx("div", {
									className: "member-section-grid",
									children: /* @__PURE__ */ jsxs(Select, {
										size: "sm",
										id: "edit-group-status",
										name: "status",
										labelText: "Status",
										defaultValue: group.status,
										children: [
											/* @__PURE__ */ jsx(SelectItem, {
												value: "active",
												text: "Active"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "pending",
												text: "Pending"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "inactive",
												text: "Inactive"
											})
										]
									})
								})
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "secondary",
						onClick: onClose,
						children: "Cancel"
					}), /* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: ArrowRight,
						disabled: saving,
						children: saving ? "Saving…" : "Save changes"
					})] })
				]
			})
		]
	});
}
//#endregion
//#region src/api/auth.ts
function changePassword(currentPassword, newPassword) {
	return getJSON("/api/v1/auth/password", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			current_password: currentPassword,
			new_password: newPassword
		})
	});
}
//#endregion
//#region src/components/admin/AccountPasswordModal.tsx
function AccountPasswordModal({ onClose }) {
	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [success, setSuccess] = useState(false);
	return /* @__PURE__ */ jsx(RegistrationModal, {
		layout: "user",
		open: true,
		onClose: () => {
			if (!busy) onClose();
		},
		size: "sm",
		children: /* @__PURE__ */ jsxs("div", {
			className: "group-create-panel",
			children: [/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: "Your account",
				title: "Reset password",
				description: "Enter your current password and choose a new password.",
				onClose,
				busy
			}), success ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(InlineNotification, {
				kind: "success",
				title: "Password updated successfully.",
				hideCloseButton: true
			}), /* @__PURE__ */ jsx(Button, {
				onClick: onClose,
				children: "Done"
			})] }) : /* @__PURE__ */ jsxs("form", {
				onSubmit: async (event) => {
					event.preventDefault();
					if (busy) return;
					setError("");
					if (newPassword !== confirmation) {
						setError("New passwords do not match.");
						return;
					}
					if (new TextEncoder().encode(newPassword).length > 72) {
						setError("New password must be at most 72 bytes.");
						return;
					}
					setBusy(true);
					try {
						await changePassword(currentPassword, newPassword);
						setCurrentPassword("");
						setNewPassword("");
						setConfirmation("");
						setSuccess(true);
					} catch (failure) {
						setError(failure instanceof Error ? failure.message : "Could not update password.");
					} finally {
						setBusy(false);
					}
				},
				children: [
					error && /* @__PURE__ */ jsx(InlineNotification, {
						kind: "error",
						title: "Could not reset password",
						subtitle: error,
						hideCloseButton: true
					}),
					/* @__PURE__ */ jsx(PasswordInput, {
						id: "account-current-password",
						labelText: "Current password",
						autoComplete: "current-password",
						required: true,
						value: currentPassword,
						disabled: busy,
						onChange: (event) => setCurrentPassword(event.target.value)
					}),
					/* @__PURE__ */ jsx(PasswordInput, {
						id: "account-new-password",
						labelText: "New password",
						helperText: "Use at least 8 characters.",
						autoComplete: "new-password",
						minLength: 8,
						required: true,
						value: newPassword,
						disabled: busy,
						onChange: (event) => setNewPassword(event.target.value)
					}),
					/* @__PURE__ */ jsx(PasswordInput, {
						id: "account-confirm-password",
						labelText: "Confirm new password",
						autoComplete: "new-password",
						required: true,
						value: confirmation,
						disabled: busy,
						onChange: (event) => setConfirmation(event.target.value)
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-actions",
						children: [/* @__PURE__ */ jsx(Button, {
							kind: "secondary",
							disabled: busy,
							onClick: onClose,
							children: "Cancel"
						}), /* @__PURE__ */ jsx(Button, {
							type: "submit",
							disabled: busy,
							children: busy ? "Saving…" : "Reset password"
						})]
					})
				]
			})]
		})
	});
}
//#endregion
//#region src/api/delete.ts
var deletableResources = [
	"users",
	"members",
	"groups",
	"group-types",
	"group-members",
	"organisations",
	"organisation-types",
	"organisation-units",
	"locations",
	"schemes",
	"policies",
	"policy-members",
	"policy-services",
	"policy-premiums",
	"providers",
	"provider-services",
	"services",
	"encounters",
	"service-utilizations",
	"roles",
	"relationship-types"
];
function deleteRecord(resource, id) {
	return getJSON(`/api/v1/${resource}/${encodeURIComponent(id)}`, { method: "DELETE" });
}
async function deleteRecords(resource, ids) {
	const results = await Promise.allSettled(ids.map((id) => deleteRecord(resource, id)));
	return {
		deleted: results.filter((result) => result.status === "fulfilled").length,
		errors: results.flatMap((result) => result.status === "rejected" ? [result.reason instanceof Error ? result.reason.message : "Could not delete record."] : [])
	};
}
//#endregion
//#region src/utils/permissions.ts
var restrictedSections = /* @__PURE__ */ new Set([
	"Schemes",
	"Policies",
	"Services",
	"Users",
	"Roles & Privileges"
]);
function isSchemeAdministrator(roles = []) {
	return roles.some((role) => role.trim().toLowerCase() === "scheme administrator");
}
function canAccessSection(section, roles = []) {
	return !restrictedSections.has(section) || isSchemeAdministrator(roles);
}
//#endregion
//#region src/components/layout/AppLayout.tsx
function AppLayout({ modals, switcher, sidebar, topbar, administration, children }) {
	return /* @__PURE__ */ jsxs("main", {
		className: "admin-shell",
		children: [
			modals,
			switcher,
			sidebar,
			/* @__PURE__ */ jsxs("section", {
				className: "admin-workspace",
				children: [topbar, children]
			}),
			administration
		]
	});
}
//#endregion
//#region src/api/resources.ts
function listMembers() {
	return getJSON("/api/v1/members");
}
function getMemberEligibility(memberNumber) {
	return getJSON(`/api/v1/eligibility/members/${encodeURIComponent(memberNumber)}`);
}
function startEncounter(payload) {
	return getJSON("/api/v1/encounters", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function getCurrentMemberEncounter(memberNumber) {
	return getJSON(`/api/v1/encounters/members/${encodeURIComponent(memberNumber)}/current`);
}
function listMemberEncounters(memberNumber) {
	return getJSON(`/api/v1/encounters/members/${encodeURIComponent(memberNumber)}/history`);
}
function listServiceUtilization(encounterID) {
	return getJSON(`/api/v1/encounters/${encounterID}/utilization`);
}
function recordServiceUtilization(encounterID, payload) {
	return getJSON(`/api/v1/encounters/${encounterID}/utilization`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function updateEncounterStatus(encounterID, status, updatedBy) {
	return getJSON(`/api/v1/encounters/${encounterID}/status`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			status,
			updated_by: updatedBy
		})
	});
}
async function downloadEncounterInvoice(encounterID, encounterNumber) {
	const token = localStorage.getItem("cbhi_access_token") ?? sessionStorage.getItem("cbhi_access_token");
	const response = await fetch(`/api/v1/encounters/${encounterID}/invoice`, { headers: {
		Accept: "application/pdf",
		...token ? { Authorization: `Bearer ${token}` } : {}
	} });
	if (!response.ok) {
		const payload = await response.json().catch(() => null);
		throw new Error(payload?.error ?? "Could not generate invoice.");
	}
	const url = URL.createObjectURL(await response.blob());
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = `invoice-${encounterNumber}.pdf`;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
}
function registerMember(payload) {
	return getJSON("/api/v1/members", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function updateMember(id, payload) {
	return getJSON(`/api/v1/members/${id}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function getMemberRegistrationDetails(id) {
	return getJSON(`/api/v1/members/${id}/registration-details`);
}
function listMemberDependants(id) {
	return getJSON(`/api/v1/members/${id}/dependants`);
}
function listGroups() {
	return getJSON("/api/v1/groups");
}
function assignGroupMember(payload) {
	return getJSON("/api/v1/group-members", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function listOrganisationPage(page = 1, pageSize = 25) {
	return getJSON(`/api/v1/organisations?page=${page}&page_size=${pageSize}`);
}
function listOrganisationTypes() {
	return getJSON("/api/v1/organisation-types");
}
function registerOrganisation(payload) {
	return getJSON("/api/v1/organisations", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function listSchemePage(page = 1, pageSize = 25) {
	return getJSON(`/api/v1/schemes?page=${page}&page_size=${pageSize}`);
}
async function listSchemes() {
	const first = await listSchemePage(1, 100);
	return [first, ...await Promise.all(Array.from({ length: Math.ceil(first.total / first.page_size) - 1 }, (_, index) => listSchemePage(index + 2, 100)))].flatMap((result) => result.items);
}
function registerScheme(payload) {
	return getJSON("/api/v1/schemes", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function listPolicies() {
	return getJSON("/api/v1/policies");
}
function registerPolicy(payload) {
	return getJSON("/api/v1/policies", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function listRelationshipTypes() {
	return getJSON("/api/v1/relationship-types");
}
function enrollPolicyMember(payload) {
	return getJSON("/api/v1/policy-members", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function listPolicyPrincipals(policyID) {
	return getJSON(`/api/v1/policies/${policyID}/principal-members`);
}
function listMemberPolicyEnrollments(memberID) {
	return getJSON(`/api/v1/members/${memberID}/policy-enrollments`);
}
function updatePolicyMember(id, payload) {
	return getJSON(`/api/v1/policy-members/${id}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function listResourceLocations(page = 1, pageSize = 25) {
	return listLocationPage(page, pageSize);
}
function listServices() {
	return getJSON("/api/v1/services");
}
function listSchemeServices(schemeID) {
	return getJSON(`/api/v1/schemes/${schemeID}/services`);
}
function listEnrollmentPolicies() {
	return getJSON("/api/v1/enrollment-packages");
}
function listEncounterServices(id) {
	return getJSON(`/api/v1/encounters/${id}/services`);
}
function getPackage(id) {
	return getJSON(`/api/v1/policies/${id}`);
}
function updatePackage(id, payload) {
	return getJSON(`/api/v1/policies/${id}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
async function downloadInsuranceCard(memberID, memberNumber, policyID) {
	const token = localStorage.getItem("cbhi_access_token") ?? sessionStorage.getItem("cbhi_access_token");
	const response = await fetch(`/api/v1/members/${memberID}/insurance-card${policyID ? `?policy_id=${policyID}` : ""}`, { headers: {
		Accept: "application/pdf",
		...token ? { Authorization: `Bearer ${token}` } : {}
	} });
	if (!response.ok) {
		const payload = await response.json().catch(() => null);
		throw new Error(payload?.error ?? "Could not generate insurance card.");
	}
	const url = URL.createObjectURL(await response.blob());
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = `insurance-card-${memberNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
function updateScheme(id, payload) {
	return getJSON(`/api/v1/schemes/${id}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function getEnrollmentPremium(id) {
	return getJSON(`/api/v1/enrollment-packages/${id}/premium`);
}
//#endregion
//#region src/components/admin/ProviderServices.tsx
function currentDate() {
	const now = /* @__PURE__ */ new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
function ProviderServices({ searchQuery }) {
	const [providers, setProviders] = useState([]);
	const [services, setServices] = useState([]);
	const [items, setItems] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [formError, setFormError] = useState("");
	const [success, setSuccess] = useState("");
	const [activeSection, setActiveSection] = useState("priced-provider-section");
	const [open, setOpen] = useState(false);
	const [saving, setSaving] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [mode, setMode] = useState("existing");
	const [selectedID, setSelectedID] = useState(null);
	const [statusFilter, setStatusFilter] = useState("all");
	const [page, setPage] = useState(1);
	const [provider, setProvider] = useState("");
	const load = useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const [p, s, rows] = await Promise.all([
				getJSON("/api/v1/providers"),
				listServices(),
				getJSON("/api/v1/provider-services")
			]);
			setProviders(p);
			setServices(s);
			setItems(rows);
			setProvider((current) => p.some((item) => String(item.id) === current) ? current : p.length === 1 ? String(p[0].id) : "");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not load services.");
		} finally {
			setLoading(false);
		}
	}, []);
	useEffect(() => {
		load();
	}, [load]);
	async function deleteSelected() {
		if (!selectedID || deleting || !window.confirm("Delete this provider service? Its record will be retained in the database.")) return;
		setDeleting(true);
		setError("");
		try {
			await deleteRecord("provider-services", selectedID);
			setSelectedID(null);
			setSuccess("Provider service deleted.");
			await load();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not delete service.");
		} finally {
			setDeleting(false);
		}
	}
	async function submit(event) {
		event.preventDefault();
		if (saving) return;
		setFormError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		try {
			if (value("effective_to") && value("effective_to") < value("effective_from")) throw new Error("End date cannot precede start date.");
			await getJSON("/api/v1/provider-services", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					provider_id: Number(provider),
					service_cost: Number(value("service_cost")),
					effective_from: value("effective_from"),
					effective_to: value("effective_to") || null,
					remarks: value("remarks") || null,
					...mode === "existing" ? { service_id: Number(value("service_id")) } : {
						service_code: value("service_code"),
						service_name: value("service_name"),
						service_type: value("service_type"),
						description: value("description") || null
					}
				})
			});
			setOpen(false);
			setSuccess("Service and cost saved.");
			await load();
		} catch (cause) {
			setFormError(cause instanceof Error ? cause.message : "Could not save service.");
		} finally {
			setSaving(false);
		}
	}
	const query = searchQuery.toLowerCase();
	const visible = items.filter((item) => `${item.service_name} ${item.service_code} ${item.provider_name}`.toLowerCase().includes(query) && (statusFilter === "all" || item.status.toLowerCase() === statusFilter));
	const pageCount = Math.max(1, Math.ceil(visible.length / 25));
	const currentPage = Math.min(page, pageCount);
	const pageItems = visible.slice((currentPage - 1) * 25, currentPage * 25);
	const selected = visible.find((item) => item.id === selectedID);
	useEffect(() => {
		setPage(1);
		setSelectedID(null);
	}, [searchQuery, statusFilter]);
	const cost = (value) => value.toLocaleString("en-UG", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	return /* @__PURE__ */ jsxs(ListPage, { children: [
		/* @__PURE__ */ jsxs(PageHeading, { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h1", { children: "Services" }), /* @__PURE__ */ jsx("p", { children: "Manage services and costs under your organisation’s providers." })] }), /* @__PURE__ */ jsxs("div", {
			className: "users-heading-actions",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "filter-control",
				children: [/* @__PURE__ */ jsx(Filter, { size: 16 }), /* @__PURE__ */ jsxs(Select, {
					id: "provider-services-filter",
					labelText: "Services filter",
					hideLabel: true,
					value: statusFilter,
					onChange: (event) => setStatusFilter(event.target.value),
					size: "md",
					children: [
						/* @__PURE__ */ jsx(SelectItem, {
							value: "all",
							text: "Filter"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "active",
							text: "Active"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "pending",
							text: "Pending"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "inactive",
							text: "Inactive"
						})
					]
				})]
			}), /* @__PURE__ */ jsx(Button, {
				className: "diagram-primary-action",
				kind: "primary",
				size: "md",
				renderIcon: Add,
				disabled: loading || !!error || !providers.length,
				onClick: () => {
					setOpen(true);
					setActiveSection("priced-provider-section");
					setFormError("");
					setSuccess("");
					setMode(services.length ? "existing" : "new");
				},
				children: "Add service"
			})]
		})] }),
		error && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(InlineNotification, {
			kind: "error",
			title: "Could not load services",
			subtitle: error,
			hideCloseButton: true
		}), /* @__PURE__ */ jsx(Button, {
			kind: "ghost",
			onClick: () => void load(),
			children: "Retry"
		})] }),
		success && /* @__PURE__ */ jsx(InlineNotification, {
			kind: "success",
			title: success,
			onClose: () => setSuccess("")
		}),
		!loading && !error && !providers.length && /* @__PURE__ */ jsx("p", { children: "No active provider is linked to your assigned organisation. A provider must be linked before you can add services." }),
		open && /* @__PURE__ */ jsx(RegistrationModal, {
			layout: "entity",
			open,
			size: "md",
			preventCloseOnClickOutside: true,
			onClose: () => {
				if (!saving) setOpen(false);
			},
			children: /* @__PURE__ */ jsxs("div", {
				className: "member-create-panel entity-registration-panel",
				children: [
					/* @__PURE__ */ jsx(RegistrationHeader, {
						eyebrow: "Service management",
						title: "Add service",
						description: "Capture provider, service, cost, and validity information.",
						busy: saving,
						onClose: () => setOpen(false)
					}),
					formError && /* @__PURE__ */ jsx(InlineNotification, {
						kind: "error",
						lowContrast: true,
						title: "Could not save service",
						subtitle: formError,
						onClose: () => setFormError("")
					}),
					/* @__PURE__ */ jsxs(RegistrationForm, {
						className: " entity-registration-form",
						onSubmit: submit,
						children: [
							/* @__PURE__ */ jsx(FormNavigation, {
								steps: [
									["priced-provider-section", "Provider"],
									["priced-service-section", "Service information"],
									["priced-validity-section", "Cost and validity"]
								],
								activeSection,
								onSelect: setActiveSection,
								label: "Service form sections"
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "member-form-sections",
								children: [
									/* @__PURE__ */ jsx(FormSection, {
										id: "priced-provider-section",
										title: /* @__PURE__ */ jsx(Fragment, { children: " Provider " }),
										icon: /* @__PURE__ */ jsx(Hospital, { size: 19 }),
										children: /* @__PURE__ */ jsx("div", {
											className: "member-section-grid",
											children: /* @__PURE__ */ jsxs(Select, {
												size: "sm",
												id: "priced-provider",
												labelText: "Provider / organisation",
												value: provider,
												onChange: (event) => setProvider(event.target.value),
												required: true,
												disabled: saving,
												children: [/* @__PURE__ */ jsx(SelectItem, {
													value: "",
													text: "Select provider"
												}), providers.map((p) => /* @__PURE__ */ jsx(SelectItem, {
													value: String(p.id),
													text: `${p.name} (${p.code})`
												}, p.id))]
											})
										})
									}),
									/* @__PURE__ */ jsx(FormSection, {
										id: "priced-service-section",
										title: /* @__PURE__ */ jsx(Fragment, { children: " Service information " }),
										icon: /* @__PURE__ */ jsx(Plan, { size: 19 }),
										children: /* @__PURE__ */ jsxs("div", {
											className: "member-section-grid",
											children: [/* @__PURE__ */ jsxs(Select, {
												size: "sm",
												id: "priced-mode",
												labelText: "Service",
												value: mode,
												onChange: (event) => setMode(event.target.value),
												disabled: saving,
												children: [/* @__PURE__ */ jsx(SelectItem, {
													value: "existing",
													text: "Use existing service"
												}), /* @__PURE__ */ jsx(SelectItem, {
													value: "new",
													text: "Create new service"
												})]
											}), mode === "existing" ? /* @__PURE__ */ jsxs(Select, {
												size: "sm",
												id: "priced-service",
												name: "service_id",
												labelText: "Service name",
												required: true,
												disabled: saving,
												children: [/* @__PURE__ */ jsx(SelectItem, {
													value: "",
													text: "Select service"
												}), services.map((s) => /* @__PURE__ */ jsx(SelectItem, {
													value: String(s.id),
													text: `${s.service_name} (${s.service_code})`
												}, s.id))]
											}) : /* @__PURE__ */ jsxs(Fragment, { children: [
												/* @__PURE__ */ jsx(TextInput, {
													size: "sm",
													id: "priced-name",
													name: "service_name",
													labelText: "Service name",
													required: true,
													disabled: saving
												}),
												/* @__PURE__ */ jsx(TextInput, {
													size: "sm",
													id: "priced-code",
													name: "service_code",
													labelText: "Service code",
													required: true,
													disabled: saving
												}),
												/* @__PURE__ */ jsx(TextInput, {
													size: "sm",
													id: "priced-type",
													name: "service_type",
													labelText: "Service type",
													required: true,
													disabled: saving
												}),
												/* @__PURE__ */ jsx(TextArea, {
													id: "priced-description",
													name: "description",
													labelText: "Description (optional)",
													rows: 3,
													disabled: saving
												})
											] })]
										})
									}),
									/* @__PURE__ */ jsx(FormSection, {
										id: "priced-validity-section",
										title: /* @__PURE__ */ jsx(Fragment, { children: " Cost and validity " }),
										icon: /* @__PURE__ */ jsx(Information, { size: 19 }),
										children: /* @__PURE__ */ jsxs("div", {
											className: "member-section-grid",
											children: [
												/* @__PURE__ */ jsx(TextInput, {
													size: "sm",
													id: "priced-cost",
													name: "service_cost",
													labelText: "Service cost (UGX / unit)",
													type: "number",
													min: "0",
													max: "9999999999999.99",
													step: "0.01",
													required: true,
													disabled: saving
												}),
												/* @__PURE__ */ jsx(TextInput, {
													size: "sm",
													id: "priced-from",
													name: "effective_from",
													labelText: "Effective from",
													type: "date",
													defaultValue: currentDate(),
													required: true,
													disabled: saving
												}),
												/* @__PURE__ */ jsx(TextInput, {
													size: "sm",
													id: "priced-to",
													name: "effective_to",
													labelText: "Effective to (optional)",
													type: "date",
													disabled: saving
												}),
												/* @__PURE__ */ jsx(TextArea, {
													id: "priced-remarks",
													name: "remarks",
													labelText: "Remarks (optional)",
													rows: 3,
													disabled: saving
												})
											]
										})
									})
								]
							}),
							/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
								type: "button",
								kind: "secondary",
								disabled: saving,
								onClick: () => setOpen(false),
								children: "Cancel"
							}), /* @__PURE__ */ jsx(Button, {
								type: "submit",
								renderIcon: ArrowRight,
								disabled: saving || !provider,
								children: saving ? "Saving…" : "Save service and cost"
							})] })
						]
					})
				]
			})
		}),
		/* @__PURE__ */ jsxs("div", {
			className: "selection-toolbar resource-selection-toolbar resource-actions-bar",
			children: [
				/* @__PURE__ */ jsx("span", { children: selected ? "1 service selected" : "Select a service to view details" }),
				/* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: Renew,
					disabled: loading,
					onClick: () => void load(),
					children: "Refresh"
				}),
				selected && /* @__PURE__ */ jsx(Button, {
					kind: "danger--ghost",
					size: "sm",
					disabled: deleting,
					onClick: () => void deleteSelected(),
					children: deleting ? "Deleting…" : "Delete"
				}),
				selected && /* @__PURE__ */ jsx("button", {
					className: "toolbar-close",
					"aria-label": "Clear selection",
					onClick: () => setSelectedID(null),
					children: "×"
				})
			]
		}),
		/* @__PURE__ */ jsxs("div", {
			className: "resource-master-detail",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "resource-table-wrap",
				children: [
					/* @__PURE__ */ jsxs("table", {
						className: "resource-table",
						children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
							/* @__PURE__ */ jsx("th", { "aria-label": "Row selection" }),
							/* @__PURE__ */ jsx("th", { children: "Service code" }),
							/* @__PURE__ */ jsx("th", { children: "Service" }),
							/* @__PURE__ */ jsx("th", { children: "Organisation" }),
							/* @__PURE__ */ jsx("th", { children: "Cost (UGX)" }),
							/* @__PURE__ */ jsx("th", { children: "Effective from" }),
							/* @__PURE__ */ jsx("th", { children: "Status" }),
							/* @__PURE__ */ jsx("th", { children: "Actions" })
						] }) }), /* @__PURE__ */ jsx("tbody", { children: !loading && !error && pageItems.map((item) => /* @__PURE__ */ jsxs("tr", {
							className: selectedID === item.id ? "selected" : "",
							onClick: () => setSelectedID(selectedID === item.id ? null : item.id),
							children: [
								/* @__PURE__ */ jsx("td", {
									onClick: (event) => event.stopPropagation(),
									children: /* @__PURE__ */ jsx(Checkbox, {
										id: `provider-service-${item.id}`,
										labelText: `Select ${item.service_name}`,
										hideLabel: true,
										checked: selectedID === item.id,
										onChange: (_, { checked }) => setSelectedID(checked ? item.id : null)
									})
								}),
								/* @__PURE__ */ jsx("td", { children: item.service_code }),
								/* @__PURE__ */ jsx("td", { children: item.service_name }),
								/* @__PURE__ */ jsx("td", { children: item.provider_name }),
								/* @__PURE__ */ jsx("td", { children: cost(item.service_cost) }),
								/* @__PURE__ */ jsx("td", { children: item.effective_from }),
								/* @__PURE__ */ jsx("td", { children: item.status }),
								/* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(Button, {
									kind: "ghost",
									size: "sm",
									hasIconOnly: true,
									renderIcon: View,
									iconDescription: `View ${item.service_name}`,
									onClick: (event) => {
										event.stopPropagation();
										setSelectedID(item.id);
									}
								}) })
							]
						}, item.id)) })]
					}),
					loading && /* @__PURE__ */ jsxs("div", {
						className: "resource-empty",
						role: "status",
						children: [/* @__PURE__ */ jsx(Hospital, { size: 28 }), /* @__PURE__ */ jsx("p", { children: "Loading services from the database…" })]
					}),
					!loading && !error && !visible.length && /* @__PURE__ */ jsxs("div", {
						className: "resource-empty",
						children: [/* @__PURE__ */ jsx(Hospital, { size: 28 }), /* @__PURE__ */ jsx("p", { children: items.length ? "No services match your search or filter." : "No services found. Add a service to get started." })]
					})
				]
			}), /* @__PURE__ */ jsx("aside", {
				className: "resource-context",
				children: selected ? /* @__PURE__ */ jsxs(Fragment, { children: [
					/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("h2", { children: selected.service_name }), /* @__PURE__ */ jsx("button", {
						"aria-label": "Close details",
						onClick: () => setSelectedID(null),
						children: "×"
					})] }),
					/* @__PURE__ */ jsx("div", {
						className: "resource-context-icon",
						children: /* @__PURE__ */ jsx(Hospital, { size: 28 })
					}),
					/* @__PURE__ */ jsx("dl", { children: [
						["Service code", selected.service_code],
						["Organisation", selected.provider_name],
						["Cost (UGX / unit)", cost(selected.service_cost)],
						["Effective from", selected.effective_from],
						["Effective to", selected.effective_to ?? "No end date"],
						["Status", selected.status]
					].map(([label, value]) => /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: label }), /* @__PURE__ */ jsx("dd", { children: value })] }, label)) })
				] }) : /* @__PURE__ */ jsxs("div", {
					className: "context-empty",
					children: [
						/* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx(Hospital, { size: 34 }) }),
						/* @__PURE__ */ jsx("h2", { children: "No service selected" }),
						/* @__PURE__ */ jsx("p", { children: "Select a service to view its cost, provider and effective dates." })
					]
				})
			})]
		}),
		/* @__PURE__ */ jsxs(ListPageFooter, { children: [/* @__PURE__ */ jsxs("span", { children: [
			"Showing ",
			visible.length ? (currentPage - 1) * 25 + 1 : 0,
			"–",
			Math.min(currentPage * 25, visible.length),
			" of ",
			visible.length,
			" services"
		] }), /* @__PURE__ */ jsxs("div", {
			className: "resource-pagination",
			children: [
				/* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					disabled: currentPage === 1,
					onClick: () => setPage(currentPage - 1),
					children: "Previous"
				}),
				/* @__PURE__ */ jsxs("b", { children: [
					"Page ",
					currentPage,
					" of ",
					pageCount
				] }),
				/* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					disabled: currentPage === pageCount,
					onClick: () => setPage(currentPage + 1),
					children: "Next"
				})
			]
		})] })
	] });
}
//#endregion
//#region src/components/admin/OperationsConsole.tsx
var allEndpoints = [
	...deletableResources.map((resource) => ({
		method: "DELETE",
		path: `/api/v1/${resource}/${resource === "users" ? "USER_UUID" : "1"}`,
		name: `Delete ${resource}`,
		group: "Delete records",
		description: "Delete the selected record while retaining it in the database. Enter its ID in the request path.",
		adminOnly: ![
			"members",
			"groups",
			"group-members",
			"policy-members",
			"encounters",
			"service-utilizations"
		].includes(resource)
	})),
	{
		method: "GET",
		path: "/health",
		name: "Health check",
		group: "System",
		description: "Check whether the API is running."
	},
	{
		method: "GET",
		path: "/api/v1/status",
		name: "System status",
		group: "System",
		description: "Read the application and database status."
	},
	{
		method: "GET",
		path: "/api/v1/auth/me",
		name: "Current user",
		group: "Authentication",
		description: "Inspect the authenticated user and assigned roles."
	},
	{
		method: "POST",
		path: "/api/v1/auth/login",
		name: "Log in",
		group: "Authentication",
		description: "Create a new authenticated session.",
		body: {
			identifier: "username",
			password: "password"
		}
	},
	{
		method: "GET",
		path: "/api/v1/locations",
		name: "List locations",
		group: "Locations",
		description: "Retrieve the administrative location hierarchy."
	},
	{
		method: "GET",
		path: "/api/v1/organisations",
		name: "List organisations",
		group: "Organisations",
		description: "Retrieve organisations stored in the CBHI database."
	},
	{
		method: "GET",
		path: "/api/v1/organisation-types",
		name: "List organisation types",
		group: "Organisations",
		description: "Retrieve organisation types available for registration."
	},
	{
		method: "POST",
		path: "/api/v1/organisations",
		name: "Register organisation",
		group: "Organisations",
		description: "Register a new organisation.",
		body: {
			code: "ORG-001",
			name: "Example Organisation",
			type_id: 1,
			parent: null,
			location: null,
			registration_number: null,
			tax_identification_number: null,
			phone_number: "0700000000",
			email: "organisation@example.org",
			registration_date: "2026-08-17",
			created_by: "portal"
		}
	},
	{
		method: "GET",
		path: "/api/v1/schemes",
		name: "List schemes",
		group: "Schemes",
		description: "Retrieve schemes and their organisations."
	},
	{
		method: "POST",
		path: "/api/v1/schemes",
		name: "Register scheme",
		group: "Schemes",
		description: "Register a scheme under an organisation.",
		body: {
			scheme_code: "SCH-001",
			name: "Example Scheme",
			scheme_type: "COMMUNITY",
			description: null,
			registration_number: null,
			start_date: "2026-08-18",
			end_date: null,
			status: "ACTIVE",
			is_active: true,
			created_by: 1,
			organisation_id: 1
		}
	},
	{
		method: "GET",
		path: "/api/v1/policies",
		name: "List packages",
		group: "Packages",
		description: "Retrieve packages and their schemes."
	},
	{
		method: "GET",
		path: "/api/v1/policies/1",
		name: "Get package",
		group: "Packages",
		description: "Retrieve one package by its numeric ID."
	},
	{
		method: "POST",
		path: "/api/v1/policies",
		name: "Create package",
		group: "Packages",
		description: "Create a package under a scheme.",
		body: {
			policy_code: "PKG-001",
			name: "Example package",
			description: null,
			scheme_id: 1,
			effective_date: "2026-08-18",
			expiry_date: "2027-08-17",
			status: "ACTIVE",
			created_by: "portal"
		}
	},
	{
		method: "GET",
		path: "/api/v1/relationship-types",
		name: "List relationship types",
		group: "Package enrollment",
		description: "Retrieve active relationship types for dependent enrollment."
	},
	{
		method: "POST",
		path: "/api/v1/policy-members",
		name: "Enroll package member",
		group: "Package enrollment",
		description: "Enroll a selected member into a package.",
		body: {
			member_id: 1,
			policy_id: 1,
			relationship_type: null,
			is_principal: true,
			effective_date: "2026-08-18",
			expiry_date: null,
			status: "active",
			created_by: "portal"
		}
	},
	{
		method: "GET",
		path: "/api/v1/members/1/policy-enrollments",
		name: "List member enrollments",
		group: "Package enrollment",
		description: "Retrieve a member's package enrollments."
	},
	{
		method: "PUT",
		path: "/api/v1/policy-members/1",
		name: "Update member enrollment",
		group: "Package enrollment",
		description: "Update an existing member package enrollment.",
		body: {
			policy_id: 1,
			relationship_type: null,
			principal_policy_member_id: null,
			is_principal: true,
			effective_date: "2026-08-18",
			expiry_date: null,
			status: "active",
			updated_by: "portal"
		}
	},
	{
		method: "GET",
		path: "/api/v1/users",
		name: "List users",
		group: "Users",
		description: "Retrieve users stored in the CBHI database."
	},
	{
		method: "POST",
		path: "/api/v1/users",
		name: "Create user",
		group: "Users",
		description: "Create a system user and assign their primary role.",
		body: {
			username: "new.user",
			password: "ChangeMe123!",
			first_name: "New",
			last_name: "User",
			email: "new.user@example.org",
			status: "active",
			is_active: true,
			created_by: "portal",
			role_name: "Data Entry Clerk",
			is_primary: true
		}
	},
	{
		method: "GET",
		path: "/api/v1/members",
		name: "List members",
		group: "Members",
		description: "Search and list enrolled CBHI members."
	},
	{
		method: "GET",
		path: "/api/v1/members/1",
		name: "Get member",
		group: "Members",
		description: "Retrieve a member by numeric ID."
	},
	{
		method: "POST",
		path: "/api/v1/members",
		name: "Register member",
		group: "Members",
		description: "Register a new CBHI member.",
		body: {
			number: "CBHI-0001",
			first_name: "Jane",
			last_name: "Doe",
			gender: "female",
			date_of_birth: "1990-01-01",
			primary_phone_number: "0700000000",
			status: "active",
			is_current: true,
			created_by: "portal",
			address: {
				country: "Uganda",
				district: "Kampala",
				address_type_code: "RESIDENTIAL",
				is_primary: true,
				status: "active",
				effective_start_date: "2026-08-17T00:00:00Z"
			}
		}
	},
	{
		method: "GET",
		path: "/api/v1/group-types",
		name: "List group types",
		group: "Groups",
		description: "Retrieve available community group types."
	},
	{
		method: "GET",
		path: "/api/v1/groups",
		name: "List groups",
		group: "Groups",
		description: "Retrieve registered community insurance groups."
	},
	{
		method: "POST",
		path: "/api/v1/group-types",
		name: "Create group type",
		group: "Groups",
		description: "Create a category for community groups.",
		body: {
			type_code: "COMMUNITY",
			type_name: "Community Association",
			description: "Community-managed health insurance group",
			status: "active",
			created_by: "portal"
		}
	},
	{
		method: "POST",
		path: "/api/v1/groups",
		name: "Register group",
		group: "Groups",
		description: "Register a new CBHI community group.",
		body: {
			group_number: "GRP-0001",
			group_name: "Example Community Group",
			total_members: 20,
			male_members: 8,
			female_members: 12,
			group_type: "Community Association",
			status: "active",
			created_by: "portal",
			is_current: true,
			address: {
				country: "Uganda",
				district: "Kampala",
				is_primary: true,
				status: "active",
				effective_start_date: "2026-08-17T00:00:00Z"
			},
			members: []
		}
	},
	{
		method: "POST",
		path: "/api/v1/group-members",
		name: "Assign group member",
		group: "Groups",
		description: "Assign an existing member to a registered group.",
		body: {
			group_number: "GRP-0001",
			member_number: "CBHI-0001",
			member_role: "member",
			join_date: "2026-08-17",
			is_current: true,
			created_by: "portal"
		}
	}
];
function OperationsConsole({ searchQuery, canAdminister = false }) {
	const endpoints = useMemo(() => allEndpoints.filter((endpoint) => canAdminister || !endpoint.adminOnly && ![
		"Schemes",
		"Packages",
		"Services",
		"Users"
	].includes(endpoint.group)), [canAdminister]);
	const [selectedIndex, setSelectedIndex] = useState(1);
	const selected = endpoints[selectedIndex];
	const [path, setPath] = useState(selected.path);
	const [body, setBody] = useState(selected.body ? JSON.stringify(selected.body, null, 2) : "");
	const [response, setResponse] = useState("");
	const [status, setStatus] = useState(null);
	const [error, setError] = useState("");
	const [running, setRunning] = useState(false);
	const groups = useMemo(() => [...new Set(endpoints.map((endpoint) => endpoint.group))], [endpoints]);
	const matchingEndpoints = useMemo(() => endpoints.map((endpoint, index) => ({
		endpoint,
		index
	})).filter(({ endpoint }) => `${endpoint.method} ${endpoint.path} ${endpoint.name} ${endpoint.group} ${endpoint.description}`.toLowerCase().includes(searchQuery.toLowerCase())), [searchQuery, endpoints]);
	function chooseEndpoint(index) {
		const endpoint = endpoints[index];
		setSelectedIndex(index);
		setPath(endpoint.path);
		setBody(endpoint.body ? JSON.stringify(endpoint.body, null, 2) : "");
		setResponse("");
		setStatus(null);
		setError("");
	}
	async function execute() {
		if (selected.method === "DELETE" && !window.confirm("Delete this record? It will be retained in the database.")) return;
		setRunning(true);
		setError("");
		setResponse("");
		setStatus(null);
		try {
			let parsedBody;
			if (selected.method === "POST" || selected.method === "PUT") try {
				parsedBody = JSON.parse(body);
			} catch {
				throw new Error("The request body is not valid JSON.");
			}
			const result = await requestJSON(path, selected.method === "POST" || selected.method === "PUT" ? {
				method: selected.method,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(parsedBody)
			} : { method: selected.method });
			setStatus(result.status);
			setResponse(JSON.stringify(result.data, null, 2));
		} catch (cause) {
			setStatus(null);
			setError(cause instanceof Error ? cause.message : "The transaction failed.");
		} finally {
			setRunning(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "operations-console",
		children: [/* @__PURE__ */ jsxs("header", {
			className: "operations-heading",
			children: [/* @__PURE__ */ jsxs("div", { children: [
				/* @__PURE__ */ jsx("p", {
					className: "eyebrow",
					children: "Authenticated API"
				}),
				/* @__PURE__ */ jsx("h1", { children: "Operations" }),
				/* @__PURE__ */ jsx("p", { children: "Run supported CBHI transactions using your current session." })
			] }), /* @__PURE__ */ jsxs("span", { children: [
				/* @__PURE__ */ jsx(Code, { size: 18 }),
				endpoints.length,
				" endpoints"
			] })]
		}), /* @__PURE__ */ jsxs("div", {
			className: "operations-layout",
			children: [/* @__PURE__ */ jsxs("aside", {
				className: "endpoint-catalog",
				"aria-label": "Available endpoints",
				children: [groups.map((group) => matchingEndpoints.some(({ endpoint }) => endpoint.group === group) && /* @__PURE__ */ jsxs("section", { children: [/* @__PURE__ */ jsx("h2", { children: group }), matchingEndpoints.map(({ endpoint, index }) => endpoint.group === group && /* @__PURE__ */ jsxs("button", {
					className: selectedIndex === index ? "active" : "",
					onClick: () => chooseEndpoint(index),
					children: [/* @__PURE__ */ jsx("b", {
						className: endpoint.method.toLowerCase(),
						children: endpoint.method
					}), /* @__PURE__ */ jsxs("span", { children: [/* @__PURE__ */ jsx("strong", { children: endpoint.name }), /* @__PURE__ */ jsx("small", { children: endpoint.path })] })]
				}, `${endpoint.method}-${endpoint.path}`))] }, group)), matchingEndpoints.length === 0 && /* @__PURE__ */ jsx("div", {
					className: "endpoint-empty",
					children: "No operations match your search."
				})]
			}), /* @__PURE__ */ jsxs("section", {
				className: "transaction-panel",
				children: [
					/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("span", {
						className: `method ${selected.method.toLowerCase()}`,
						children: selected.method
					}), /* @__PURE__ */ jsx("h2", { children: selected.name })] }), /* @__PURE__ */ jsx("p", { children: selected.description })] }),
					/* @__PURE__ */ jsx(TextInput, {
						id: "operation-path",
						labelText: "Request path",
						value: path,
						onChange: (event) => setPath(event.target.value)
					}),
					(selected.method === "POST" || selected.method === "PUT") && /* @__PURE__ */ jsx(TextArea, {
						id: "operation-body",
						labelText: "JSON request body",
						rows: 12,
						value: body,
						onChange: (event) => setBody(event.target.value)
					}),
					/* @__PURE__ */ jsx(Button, {
						className: "execute-button",
						renderIcon: running ? Renew : ArrowRight,
						disabled: running || !path,
						onClick: execute,
						children: running ? "Running transaction…" : "Run transaction"
					}),
					error && /* @__PURE__ */ jsx(InlineNotification, {
						kind: "error",
						lowContrast: true,
						title: "Transaction failed",
						subtitle: error,
						onClose: () => setError("")
					}),
					(response || status) && /* @__PURE__ */ jsxs("div", {
						className: "operation-response",
						children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("span", { children: [/* @__PURE__ */ jsx(Checkmark, { size: 16 }), "Request completed"] }), status && /* @__PURE__ */ jsxs("b", { children: ["HTTP ", status] })] }), /* @__PURE__ */ jsx("pre", { children: response })]
					})
				]
			})]
		})]
	});
}
//#endregion
//#region src/components/admin/PolicyCreatePanel.tsx
function currentLocalDate() {
	const today = /* @__PURE__ */ new Date();
	return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}
function PolicyCreatePanel({ createdBy, onClose, onCreated, initial, scheme }) {
	const [schemes, setSchemes] = useState(scheme ? [scheme] : []);
	const [loading, setLoading] = useState(!scheme);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [activeSection, setActiveSection] = useState("package-information");
	const [catalog, setCatalog] = useState([]);
	const [selectedServices, setSelectedServices] = useState([]);
	const [schemeID, setSchemeID] = useState(scheme ? String(scheme.id) : initial ? String(initial.scheme_id) : "");
	const [loadingServices, setLoadingServices] = useState(false);
	const [servicesError, setServicesError] = useState("");
	const [serviceRetry, setServiceRetry] = useState(0);
	useEffect(() => {
		if (scheme) return;
		listSchemes().then((items) => setSchemes(items.filter((item) => item.is_active))).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}, []);
	useEffect(() => {
		let cancelled = false;
		setCatalog([]);
		setSelectedServices([]);
		setServicesError("");
		if (!schemeID) {
			setLoadingServices(false);
			return;
		}
		setLoadingServices(true);
		listSchemeServices(Number(schemeID)).then((items) => {
			if (!cancelled) {
				const existing = initial && String(initial.scheme_id) === schemeID ? initial.services.map((s) => ({
					id: s.service_id,
					service_name: s.service_name,
					service_code: s.service_code
				})) : [];
				setCatalog([...items, ...existing.filter((s) => !items.some((i) => i.id === s.id))]);
				setSelectedServices(existing);
			}
		}).catch((cause) => {
			if (!cancelled) setServicesError(cause.message);
		}).finally(() => {
			if (!cancelled) setLoadingServices(false);
		});
		return () => {
			cancelled = true;
		};
	}, [schemeID, serviceRetry]);
	async function submit(event) {
		event.preventDefault();
		if (saving) return;
		setError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const effectiveDate = value("effective_date");
		const expiryDate = value("expiry_date");
		if (expiryDate && expiryDate < effectiveDate) {
			setError("Expiry date cannot precede effective date.");
			setSaving(false);
			return;
		}
		try {
			if (loadingServices || servicesError || selectedServices.length === 0) throw new Error("Select at least one service for this package.");
			const services = selectedServices.map((service) => ({ service_id: service.id }));
			const premiums = [{
				premium_amount: Number(value("premium")),
				payment_frequency: value("frequency"),
				max_dependants: Number(value("dependants")),
				status: "ACTIVE"
			}];
			await (initial ? (payload) => updatePackage(initial.id, payload) : registerPolicy)({
				services,
				premiums,
				policy_code: value("policy_code"),
				name: value("name"),
				description: value("description") || null,
				scheme_id: scheme?.id ?? Number(schemeID),
				effective_date: effectiveDate,
				expiry_date: expiryDate || null,
				status: "ACTIVE",
				created_by: createdBy
			});
			onCreated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Package registration failed.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel entity-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " Package management " }),
				title: initial ? "Edit package" : "Create package",
				description: /* @__PURE__ */ jsx(Fragment, { children: " Define the package, included services, and premium. " }),
				onClose,
				busy: saving
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not create package",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " entity-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsx(FormNavigation, {
						steps: [["package-information", "Package information"], ["package-premiums", "Premium"]],
						activeSection,
						onSelect: setActiveSection,
						label: "Package form sections"
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [/* @__PURE__ */ jsxs(FormSection, {
							id: "package-information",
							title: "Package information",
							icon: /* @__PURE__ */ jsx(Gift, { size: 19 }),
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "member-section-grid package-heading-grid",
									children: [
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "policy-scheme",
											name: "scheme_id",
											labelText: "Scheme",
											value: schemeID,
											onChange: (event) => {
												setSchemeID(event.target.value);
												setCatalog([]);
												setSelectedServices([]);
											},
											disabled: !!scheme || loading || saving,
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loading ? "Loading schemes…" : "Select scheme"
											}), schemes.map((item) => /* @__PURE__ */ jsx(SelectItem, {
												value: String(item.id),
												text: item.name
											}, item.id))]
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "policy-name",
											name: "name",
											labelText: "Package name",
											defaultValue: initial?.name,
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "policy-code",
											name: "policy_code",
											labelText: "Package code",
											defaultValue: initial?.policy_code,
											required: true
										}),
										/* @__PURE__ */ jsx(MultiSelect, {
											id: "package-included-services",
											titleText: "Services",
											label: loadingServices ? "Loading provider services…" : "Select services",
											items: catalog,
											itemToString: (item) => item ? `${item.service_name} (${item.service_code})` : "",
											selectedItems: selectedServices,
											onChange: ({ selectedItems }) => setSelectedServices(selectedItems ?? []),
											disabled: loadingServices || saving || !schemeID || !!servicesError || catalog.length === 0,
											size: "sm"
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "policy-effective-date",
											name: "effective_date",
											type: "date",
											labelText: "Start date",
											defaultValue: initial?.effective_date?.slice(0, 10) ?? currentLocalDate(),
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "policy-expiry-date",
											name: "expiry_date",
											type: "date",
											labelText: "Expiry date",
											defaultValue: initial?.expiry_date?.slice(0, 10)
										}),
										/* @__PURE__ */ jsx(TextArea, {
											id: "policy-description",
											name: "description",
											labelText: "Description",
											defaultValue: initial?.description ?? "",
											rows: 3
										})
									]
								}),
								servicesError && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(InlineNotification, {
									kind: "error",
									lowContrast: true,
									title: "Could not load provider services",
									subtitle: servicesError,
									hideCloseButton: true
								}), /* @__PURE__ */ jsx(Button, {
									kind: "ghost",
									size: "sm",
									onClick: () => setServiceRetry((value) => value + 1),
									children: "Retry"
								})] }),
								schemeID && !loadingServices && !servicesError && catalog.length === 0 && /* @__PURE__ */ jsx("p", { children: "No current provider services are available for this scheme. Add services under its provider before creating a package." })
							]
						}), /* @__PURE__ */ jsx(FormSection, {
							id: "package-premiums",
							title: "Premium",
							icon: /* @__PURE__ */ jsx(Information, { size: 19 }),
							children: /* @__PURE__ */ jsxs("div", {
								className: "member-section-grid package-premium-grid",
								children: [
									/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: `premium`,
										name: `premium`,
										labelText: "Premium amount",
										type: "number",
										min: 0,
										max: "9999999999999.99",
										step: "0.01",
										defaultValue: initial?.premiums?.[0]?.premium_amount,
										required: true
									}),
									/* @__PURE__ */ jsxs(Select, {
										size: "sm",
										id: `frequency`,
										name: `frequency`,
										labelText: "Payment frequency",
										defaultValue: initial?.premiums?.[0]?.payment_frequency ?? "ANNUALLY",
										required: true,
										children: [
											/* @__PURE__ */ jsx(SelectItem, {
												value: "MONTHLY",
												text: "Monthly"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "QUARTERLY",
												text: "Quarterly"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "SEMI_ANNUALLY",
												text: "Semi-annually"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "ANNUALLY",
												text: "Annually"
											})
										]
									}),
									/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: `dependants`,
										name: `dependants`,
										labelText: "Maximum dependants",
										type: "number",
										min: 0,
										max: 2147483647,
										step: "1",
										defaultValue: initial?.premiums?.[0]?.max_dependants ?? 0,
										required: true
									})
								]
							})
						})]
					}),
					/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "secondary",
						disabled: saving,
						onClick: onClose,
						children: "Cancel"
					}), /* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: ArrowRight,
						disabled: saving || loading || loadingServices || !!servicesError || schemes.length === 0 || selectedServices.length === 0,
						children: saving ? "Saving…" : initial ? "Save changes" : "Create package"
					})] })
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/PolicyEditPanel.tsx
function PolicyEditPanel({ id, updatedBy, onClose, onUpdated }) {
	const [item, setItem] = useState(null);
	const [error, setError] = useState("");
	const [retry, setRetry] = useState(0);
	useEffect(() => {
		let cancelled = false;
		setError("");
		getPackage(id).then((value) => {
			if (!cancelled) setItem(value);
		}).catch((cause) => {
			if (!cancelled) setError(cause.message);
		});
		return () => {
			cancelled = true;
		};
	}, [id, retry]);
	if (error) return /* @__PURE__ */ jsxs(Fragment, { children: [
		/* @__PURE__ */ jsx(InlineNotification, {
			kind: "error",
			title: "Could not load package",
			subtitle: error,
			hideCloseButton: true
		}),
		/* @__PURE__ */ jsx(Button, {
			kind: "ghost",
			onClick: () => setRetry(retry + 1),
			children: "Retry"
		}),
		/* @__PURE__ */ jsx(Button, {
			kind: "secondary",
			onClick: onClose,
			children: "Close"
		})
	] });
	if (!item) return /* @__PURE__ */ jsx("p", {
		role: "status",
		children: "Loading package details…"
	});
	return /* @__PURE__ */ jsx(PolicyCreatePanel, {
		initial: item,
		createdBy: updatedBy,
		onClose,
		onCreated: onUpdated
	});
}
//#endregion
//#region src/components/admin/EnrollmentPaymentFields.tsx
function localNow() {
	const now = /* @__PURE__ */ new Date();
	return (/* @__PURE__ */ new Date(now.getTime() - now.getTimezoneOffset() * 6e4)).toISOString().slice(0, 16);
}
function enrollmentPayment(data) {
	const value = (key) => String(data.get(`payment_${key}`) ?? "").trim();
	const amount = value("amount");
	const dependants = Number(value("dependants"));
	if (!Number.isInteger(dependants) || dependants < 0) throw new Error("Enter a non-negative whole number of dependants.");
	if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount)) throw new Error("Enter a valid payment amount with at most two decimal places.");
	return {
		dependants_covered: dependants,
		receipt_number: value("receipt"),
		payment_reference: value("reference"),
		payment_date: value("date"),
		payment_amount: amount,
		payment_method: value("method"),
		paid_by: value("payer")
	};
}
function EnrollmentPaymentFields({ policyID, payer = "" }) {
	const [dependants, setDependants] = useState("0");
	const [maxDependants, setMaxDependants] = useState();
	const [amount, setAmount] = useState("");
	const [premium, setPremium] = useState();
	const [error, setError] = useState("");
	useEffect(() => {
		let cancelled = false;
		setAmount("");
		setPremium(void 0);
		setDependants("0");
		setMaxDependants(void 0);
		setError("");
		if (policyID) getEnrollmentPremium(Number(policyID)).then((item) => {
			if (cancelled) return;
			const price = item.premiums[0]?.premium_amount;
			if (price === void 0) {
				setError("This package has no active premium.");
				return;
			}
			setMaxDependants(item.premiums[0].max_dependants);
			setPremium(Number(price));
			setAmount(Number(price).toFixed(2));
		}).catch((cause) => {
			if (!cancelled) setError(cause.message);
		});
		return () => {
			cancelled = true;
		};
	}, [policyID]);
	const dependantCount = Number(dependants);
	const dependantError = dependants !== "" && (!Number.isInteger(dependantCount) || dependantCount < 0) ? "Enter a non-negative whole number of dependants." : maxDependants !== void 0 && dependantCount > maxDependants ? `This package covers a maximum of ${maxDependants} dependants.` : "";
	const total = premium === void 0 ? void 0 : Math.round(premium * 100) * (1 + (Number(dependants) || 0)) / 100;
	function changeDependants(value) {
		setDependants(value);
		if (premium !== void 0) setAmount((Math.round(premium * 100) * (1 + (Number(value) || 0)) / 100).toFixed(2));
	}
	return /* @__PURE__ */ jsxs("div", {
		style: { gridColumn: "1 / -1" },
		children: [error && /* @__PURE__ */ jsx(InlineNotification, {
			kind: "error",
			title: "Could not load premium",
			subtitle: error,
			hideCloseButton: true
		}), /* @__PURE__ */ jsxs("div", {
			className: "member-section-grid enrollment-payment-grid",
			children: [
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-dependants",
					name: "payment_dependants",
					labelText: "Number of dependants to cover",
					type: "number",
					min: "0",
					max: maxDependants,
					step: "1",
					invalid: Boolean(dependantError),
					invalidText: dependantError,
					value: dependants,
					onChange: (event) => changeDependants(event.target.value),
					helperText: maxDependants === void 0 ? "Enter 0 for individual coverage." : `Enter 0 for individual coverage. Package maximum: ${maxDependants}.`,
					required: true
				}),
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-total-premium",
					labelText: "Total payable (UGX)",
					value: total === void 0 ? "" : total.toFixed(2),
					readOnly: true,
					helperText: "Package premium × (1 principal + number of dependants)."
				}),
				/* @__PURE__ */ jsxs(Select, {
					size: "sm",
					id: "payment-method",
					name: "payment_method",
					labelText: "Payment method",
					defaultValue: "",
					required: true,
					children: [
						/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: "Select payment method"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "CASH",
							text: "Cash"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "MOBILE_MONEY",
							text: "Mobile money"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "BANK_TRANSFER",
							text: "Bank transfer"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "CARD",
							text: "Card"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "CHEQUE",
							text: "Cheque"
						})
					]
				}),
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-receipt",
					name: "payment_receipt",
					labelText: "Receipt number",
					maxLength: 255,
					required: true
				}),
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-reference",
					name: "payment_reference",
					labelText: "Payment reference (optional)",
					maxLength: 255
				}),
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-date",
					name: "payment_date",
					labelText: "Payment date",
					type: "datetime-local",
					defaultValue: localNow(),
					required: true
				}),
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-amount",
					name: "payment_amount",
					labelText: "Payment amount (UGX)",
					type: "number",
					min: "0",
					max: total,
					step: "0.01",
					value: amount,
					onChange: (event) => setAmount(event.target.value),
					helperText: premium === void 0 ? "Select a package to load its premium." : `Base premium: UGX ${premium.toLocaleString()}. Total due: UGX ${total?.toLocaleString()}. Partial payment is allowed.`,
					required: true
				}),
				/* @__PURE__ */ jsx(TextInput, {
					size: "sm",
					id: "payment-payer",
					name: "payment_payer",
					labelText: "Paid by",
					defaultValue: payer,
					maxLength: 255,
					required: true
				})
			]
		})]
	});
}
//#endregion
//#region src/components/admin/MemberCreatePanel.tsx
var levels$2 = [
	"country",
	"sub_region",
	"district",
	"county",
	"subcounty",
	"parish",
	"village"
];
var emptyAddress$1 = () => ({
	...Object.fromEntries(levels$2.map((level) => [level, ""])),
	country: "Uganda"
});
var today$3 = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
var ugandaPhonePattern = /^(?:0[2-7]\d{8}|\+?256[2-7]\d{8})$/;
var normalizePhone = (value) => value.replace(/[\s()-]/g, "");
function MemberCreatePanel({ createdBy, onClose, onCreated, dependentOf }) {
	const [locations, setLocations] = useState([]);
	const [groups, setGroups] = useState([]);
	const [packages, setPackages] = useState([]);
	const [relationshipTypes, setRelationshipTypes] = useState([]);
	const [principals, setPrincipals] = useState([]);
	const [loadingGroups, setLoadingGroups] = useState(true);
	const [loadingLocations, setLoadingLocations] = useState(true);
	const [address, setAddress] = useState(emptyAddress$1);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");
	const [affiliation, setAffiliation] = useState(dependentOf ? "household" : "group");
	const [selectedPackage, setSelectedPackage] = useState("");
	const [principal, setPrincipal] = useState(!dependentOf);
	const [selectedPrincipal, setSelectedPrincipal] = useState("");
	const [loadingPrincipals, setLoadingPrincipals] = useState(false);
	const [fieldErrors, setFieldErrors] = useState({});
	const [activeSection, setActiveSection] = useState("personal-information");
	const [gender, setGender] = useState("");
	const [enrollNow, setEnrollNow] = useState(Boolean(dependentOf));
	const controlPrefix = dependentOf ? `dependant-${dependentOf.id}` : "member-registration";
	useEffect(() => {
		listGroups().then((items) => setGroups(items.filter((group) => group.is_current && group.status.toLowerCase() === "active"))).catch((cause) => setError(cause.message)).finally(() => setLoadingGroups(false));
		listLocations().then(setLocations).catch((cause) => setError(cause.message)).finally(() => setLoadingLocations(false));
		listEnrollmentPolicies().then((items) => setPackages(items.filter((item) => item.status.toLowerCase() === "active"))).catch((cause) => setError(cause.message));
		listRelationshipTypes().then(setRelationshipTypes).catch((cause) => setError(cause.message));
	}, []);
	useEffect(() => {
		if (!dependentOf) return;
		listMemberPolicyEnrollments(dependentOf.id).then((items) => {
			const enrollment = items.find((item) => item.is_principal && item.status.toLowerCase() === "active");
			if (!enrollment) return;
			setSelectedPackage(String(enrollment.policy_id));
			setSelectedPrincipal(String(enrollment.id));
			setLoadingPrincipals(true);
			listPolicyPrincipals(enrollment.policy_id).then(setPrincipals).catch((cause) => setError(cause.message)).finally(() => setLoadingPrincipals(false));
		}).catch((cause) => setError(cause.message));
	}, [dependentOf]);
	function optionsFor(level) {
		const position = levels$2.indexOf(level);
		const parents = levels$2.slice(0, position);
		if (parents.some((parent) => !address[parent])) return [];
		return [...new Set(locations.filter((location) => parents.every((parent) => location[parent] === address[parent])).map((location) => location[level]).filter((value) => Boolean(value)))].sort();
	}
	function updateAddress(level, value) {
		const position = levels$2.indexOf(level);
		setAddress((current) => ({
			...current,
			...Object.fromEntries(levels$2.slice(position + 1).map((child) => [child, ""])),
			[level]: value
		}));
	}
	function choosePackage(id) {
		setSelectedPackage(id);
		setSelectedPrincipal("");
		setPrincipals([]);
		if (!id) return;
		setLoadingPrincipals(true);
		listPolicyPrincipals(Number(id)).then(setPrincipals).catch((cause) => setError(cause.message)).finally(() => setLoadingPrincipals(false));
	}
	async function submit(event) {
		event.preventDefault();
		setError("");
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const validationErrors = {};
		const primaryPhone = normalizePhone(value("primary_phone_number"));
		const alternatePhone = normalizePhone(value("alternate_phone_number"));
		if (primaryPhone && !ugandaPhonePattern.test(primaryPhone)) validationErrors.primary_phone_number = "Enter a valid Ugandan phone number, for example 0772123456 or +256772123456.";
		if (alternatePhone && !ugandaPhonePattern.test(alternatePhone)) validationErrors.alternate_phone_number = "Enter a valid Ugandan phone number, for example 0702123456.";
		if (value("date_of_birth") > today$3) validationErrors.date_of_birth = "Date of birth cannot be in the future.";
		if (enrollNow && value("expiry_date") && value("expiry_date") < value("effective_date")) validationErrors.expiry_date = "Expiry date cannot be before the effective date.";
		setFieldErrors(validationErrors);
		if (Object.keys(validationErrors).length > 0) return;
		setSubmitting(true);
		try {
			await registerMember({
				national_id_number: value("national_id_number").toUpperCase() || null,
				first_name: value("first_name").toUpperCase(),
				last_name: value("last_name").toUpperCase(),
				gender: value("gender") || null,
				nationality: value("nationality") || null,
				date_of_birth: value("date_of_birth"),
				primary_phone_number: primaryPhone || null,
				alternate_phone_number: alternatePhone || null,
				email: value("email") || null,
				occupation: value("occupation") || null,
				level_of_education: value("education") || null,
				status: "active",
				is_current: true,
				created_by: createdBy,
				address: {
					...Object.fromEntries(levels$2.map((level) => [level, address[level] || null])),
					address_type_code: value("address_type_code"),
					is_primary: true,
					status: "active",
					effective_start_date: (/* @__PURE__ */ new Date()).toISOString()
				},
				...affiliation === "group" ? { group_assignment: {
					group_number: value("group_number"),
					member_role: "member",
					join_date: today$3,
					is_current: true,
					created_by: createdBy
				} } : {},
				...enrollNow ? { policy_enrollment: {
					...principal ? { payment: enrollmentPayment(data) } : {},
					policy_id: Number(value("policy_id")),
					relationship_type: principal ? null : Number(value("relationship_type")),
					principal_policy_member_id: principal ? null : Number(value("principal_policy_member_id")),
					is_principal: principal,
					effective_date: value("effective_date"),
					expiry_date: value("expiry_date") || null,
					status: "active",
					created_by: createdBy
				} } : {}
			});
			onCreated();
		} catch (cause) {
			const message = cause instanceof Error ? cause.message : "Member registration failed.";
			if (/national id.*already exists/i.test(message)) setFieldErrors((current) => ({
				...current,
				national_id_number: "This National ID is already registered to another member."
			}));
			setError(message);
		} finally {
			setSubmitting(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " Member management " }),
				title: /* @__PURE__ */ jsxs(Fragment, { children: [
					" ",
					dependentOf ? `Add dependant for ${dependentOf.first_name} ${dependentOf.last_name}` : "Register and enroll member",
					" "
				] }),
				description: /* @__PURE__ */ jsxs(Fragment, { children: [
					" ",
					dependentOf ? "Register and link a dependant to this principal member's package." : "Register the member, enroll them in a package, and generate their member number in one transaction.",
					" "
				] }),
				onClose
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: dependentOf ? "Could not add dependant" : "Could not register and enroll member",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs("form", {
				className: "member-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsxs("aside", {
						className: "member-step-rail",
						"aria-label": "Registration sections",
						children: [/* @__PURE__ */ jsx("ol", { children: [
							[
								"personal-information",
								"Personal information",
								"Basic details about the member"
							],
							[
								"contact-information",
								"Contact information",
								"Phone, email and address"
							],
							[
								"location-details",
								"Location details",
								"Member's place of residence"
							],
							[
								"enrollment-details",
								"Enrollment details",
								"Package and coverage"
							],
							[
								"review-confirm",
								"Review and confirm",
								"Verify and submit"
							]
						].map(([id, title, description], index) => /* @__PURE__ */ jsx("li", {
							className: activeSection === id ? "active" : "",
							children: /* @__PURE__ */ jsxs("a", {
								href: `#${id}`,
								onClick: () => setActiveSection(id),
								children: [/* @__PURE__ */ jsx("span", { children: index + 1 }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: title }), /* @__PURE__ */ jsx("small", { children: description })] })]
							})
						}, id)) }), /* @__PURE__ */ jsxs("div", {
							className: "member-help",
							children: [
								/* @__PURE__ */ jsx("b", { children: "Need help?" }),
								/* @__PURE__ */ jsx("p", { children: "If you need assistance registering a member, please contact your system administrator." }),
								/* @__PURE__ */ jsxs("button", {
									type: "button",
									children: ["View help guide ", /* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "↗"
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							/* @__PURE__ */ jsx(FormSection, {
								id: "personal-information",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Personal information " }),
								icon: /* @__PURE__ */ jsx(User, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsxs(RadioButtonGroup, {
											className: "member-affiliation-options",
											legendText: "Member affiliation",
											name: "member_affiliation",
											orientation: "horizontal",
											valueSelected: affiliation,
											onChange: (value) => setAffiliation(String(value)),
											children: [/* @__PURE__ */ jsx(RadioButton, {
												id: `${controlPrefix}-affiliation-group`,
												labelText: "Group",
												value: "group"
											}), /* @__PURE__ */ jsx(RadioButton, {
												id: `${controlPrefix}-affiliation-household`,
												labelText: "Household",
												value: "household"
											})]
										}),
										affiliation === "group" && /* @__PURE__ */ jsxs(Select, {
											className: "member-group-selection",
											id: "member-group",
											name: "group_number",
											labelText: "Group",
											disabled: loadingGroups,
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingGroups ? "Loading groups…" : groups.length ? "Select group" : "No active groups available"
											}), groups.map((group) => /* @__PURE__ */ jsx(SelectItem, {
												value: group.group_number,
												text: `${group.group_name} (${group.group_number})`
											}, group.id))]
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-nationality",
											name: "nationality",
											labelText: "Nationality",
											defaultValue: "Ugandan",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-nin",
											name: "national_id_number",
											labelText: "National ID number",
											invalid: Boolean(fieldErrors.national_id_number),
											invalidText: fieldErrors.national_id_number,
											onChange: () => setFieldErrors((current) => ({
												...current,
												national_id_number: ""
											}))
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-first-name",
											name: "first_name",
											labelText: "First name",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-last-name",
											name: "last_name",
											labelText: "Last name",
											required: true
										}),
										/* @__PURE__ */ jsxs(RadioButtonGroup, {
											className: "member-gender-options",
											legendText: "Sex",
											name: "gender",
											orientation: "horizontal",
											valueSelected: gender,
											onChange: (value) => setGender(String(value)),
											children: [/* @__PURE__ */ jsx(RadioButton, {
												id: `${controlPrefix}-gender-female`,
												labelText: "Female",
												value: "female"
											}), /* @__PURE__ */ jsx(RadioButton, {
												id: `${controlPrefix}-gender-male`,
												labelText: "Male",
												value: "male"
											})]
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-dob",
											name: "date_of_birth",
											type: "date",
											labelText: "Date of birth",
											max: today$3,
											invalid: Boolean(fieldErrors.date_of_birth),
											invalidText: fieldErrors.date_of_birth,
											onChange: () => setFieldErrors((current) => ({
												...current,
												date_of_birth: ""
											})),
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-occupation",
											name: "occupation",
											labelText: "Occupation"
										}),
										/* @__PURE__ */ jsxs(Select, {
											id: "member-level-of-education",
											name: "education",
											labelText: "Level of education",
											defaultValue: "",
											children: [
												/* @__PURE__ */ jsx(SelectItem, {
													value: "",
													text: "Select level of education"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "Primary",
													text: "Primary"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "Secondary",
													text: "Secondary"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "Certificate",
													text: "Certificate"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "Diploma",
													text: "Diploma"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "Undergraduate",
													text: "Undergraduate"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "Postgraduate",
													text: "Postgraduate"
												})
											]
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "contact-information",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Contact information " }),
								icon: /* @__PURE__ */ jsx(Phone, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-phone",
											name: "primary_phone_number",
											type: "tel",
											labelText: "Primary phone number",
											placeholder: "+256 700 000 000",
											invalid: Boolean(fieldErrors.primary_phone_number),
											invalidText: fieldErrors.primary_phone_number,
											onChange: () => setFieldErrors((current) => ({
												...current,
												primary_phone_number: ""
											}))
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-alt-phone",
											name: "alternate_phone_number",
											type: "tel",
											labelText: "Alternate phone number",
											invalid: Boolean(fieldErrors.alternate_phone_number),
											invalidText: fieldErrors.alternate_phone_number,
											onChange: () => setFieldErrors((current) => ({
												...current,
												alternate_phone_number: ""
											}))
										}),
										/* @__PURE__ */ jsx(TextInput, {
											id: "member-email",
											name: "email",
											type: "email",
											labelText: "Email address"
										}),
										/* @__PURE__ */ jsxs(Select, {
											id: "member-address-type",
											name: "address_type_code",
											labelText: "Address type",
											defaultValue: "RESIDENTIAL",
											required: true,
											children: [
												/* @__PURE__ */ jsx(SelectItem, {
													value: "RESIDENTIAL",
													text: "Residential"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "WORK",
													text: "Work"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "POSTAL",
													text: "Postal"
												})
											]
										})
									]
								})
							}),
							/* @__PURE__ */ jsxs("section", {
								className: "member-form-section",
								id: "location-details",
								children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("span", { children: /* @__PURE__ */ jsx(Location, { size: 19 }) }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", { children: "Primary location" }), /* @__PURE__ */ jsx("small", { children: "Uganda" })] })] }), /* @__PURE__ */ jsx("div", {
									className: "member-section-grid",
									children: levels$2.slice(1).map((level, index) => {
										const options = optionsFor(level);
										const label = level === "sub_region" ? "Sub-region" : level === "subcounty" ? "Subcounty" : level[0].toUpperCase() + level.slice(1);
										const parentLevel = levels$2[index];
										return /* @__PURE__ */ jsxs(Select, {
											id: `member-${level}`,
											labelText: label,
											value: address[level],
											disabled: loadingLocations || !address[parentLevel],
											onChange: (event) => updateAddress(level, event.target.value),
											required: level === "sub_region",
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingLocations ? "Loading locations…" : `Select ${label.toLowerCase()}`
											}), options.map((option) => /* @__PURE__ */ jsx(SelectItem, {
												value: option,
												text: option
											}, option))]
										}, level);
									})
								})]
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "enrollment-details",
								title: "Package enrollment",
								icon: /* @__PURE__ */ jsx(Security, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [!dependentOf && /* @__PURE__ */ jsxs("div", {
										className: "member-enrollment-options",
										children: [/* @__PURE__ */ jsx(Checkbox, {
											id: "register-with-enrollment",
											labelText: "Enroll on package",
											checked: enrollNow,
											onChange: (_, data) => setEnrollNow(data.checked)
										}), enrollNow && /* @__PURE__ */ jsx(Checkbox, {
											id: `${controlPrefix}-principal`,
											labelText: "Principal member",
											checked: principal,
											onChange: (_, data) => setPrincipal(data.checked)
										})]
									}), enrollNow && /* @__PURE__ */ jsxs(Fragment, { children: [
										/* @__PURE__ */ jsxs("div", {
											className: "member-section-grid enrollment-payment-grid",
											children: [
												/* @__PURE__ */ jsxs(Select, {
													id: "registration-package",
													name: "policy_id",
													labelText: "Package",
													value: selectedPackage,
													onChange: (event) => choosePackage(event.target.value),
													required: true,
													children: [/* @__PURE__ */ jsx(SelectItem, {
														value: "",
														text: packages.length ? "Select package" : "No active packages available"
													}), packages.map((item) => /* @__PURE__ */ jsx(SelectItem, {
														value: String(item.id),
														text: `${item.policy_code} — ${item.name}`
													}, item.id))]
												}),
												/* @__PURE__ */ jsx(TextInput, {
													id: "registration-effective-date",
													name: "effective_date",
													type: "date",
													labelText: "Start date",
													defaultValue: today$3,
													readOnly: true,
													required: true
												}),
												/* @__PURE__ */ jsx(TextInput, {
													id: "registration-expiry-date",
													name: "expiry_date",
													type: "date",
													labelText: "End date",
													invalid: Boolean(fieldErrors.expiry_date),
													invalidText: fieldErrors.expiry_date,
													onChange: () => setFieldErrors((current) => ({
														...current,
														expiry_date: ""
													}))
												})
											]
										}),
										principal && /* @__PURE__ */ jsx(EnrollmentPaymentFields, { policyID: selectedPackage }),
										!principal && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs(Select, {
											id: "registration-principal-member",
											name: "principal_policy_member_id",
											labelText: "Principal member to link",
											disabled: !selectedPackage || loadingPrincipals,
											value: selectedPrincipal,
											onChange: (event) => setSelectedPrincipal(event.target.value),
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingPrincipals ? "Loading principal members…" : principals.length ? "Select principal member" : "No principal member enrolled in this package"
											}), principals.map((item) => /* @__PURE__ */ jsx(SelectItem, {
												value: String(item.policy_member_id),
												text: `${item.member_name}${item.member_number ? ` (${item.member_number})` : ""}`
											}, item.policy_member_id))]
										}), /* @__PURE__ */ jsxs(Select, {
											id: "registration-relationship",
											name: "relationship_type",
											labelText: "Relationship to principal",
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: "Select relationship type"
											}), relationshipTypes.map((item) => /* @__PURE__ */ jsx(SelectItem, {
												value: String(item.id),
												text: `${item.code} — ${item.description}`
											}, item.id))]
										})] })
									] })]
								})
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, {
						id: "review-confirm",
						children: [/* @__PURE__ */ jsx(Button, {
							type: "button",
							kind: "secondary",
							onClick: onClose,
							children: "Cancel"
						}), /* @__PURE__ */ jsx(Button, {
							type: "submit",
							renderIcon: ArrowRight,
							disabled: submitting || loadingLocations || enrollNow && packages.length === 0 || affiliation === "group" && (loadingGroups || groups.length === 0) || enrollNow && !principal && principals.length === 0,
							children: submitting ? "Registering…" : "Save member"
						})]
					})
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/MemberEditPanel.tsx
var optional = (data, key) => String(data.get(key) ?? "").trim() || null;
var levels$1 = [
	"country",
	"sub_region",
	"district",
	"county",
	"subcounty",
	"parish",
	"village"
];
function MemberEditPanel({ member, updatedBy, onClose, onUpdated, onAddDependant, onEditEnrollment }) {
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [deceased, setDeceased] = useState(Boolean(member.deceased));
	const [locations, setLocations] = useState([]);
	const [groups, setGroups] = useState([]);
	const [address, setAddress] = useState({
		country: "Uganda",
		sub_region: "",
		district: "",
		county: "",
		subcounty: "",
		parish: "",
		village: ""
	});
	const [addressType, setAddressType] = useState("RESIDENTIAL");
	const [affiliation, setAffiliation] = useState("household");
	const [groupNumber, setGroupNumber] = useState("");
	const [loadingDetails, setLoadingDetails] = useState(true);
	useEffect(() => {
		Promise.all([
			listLocations(),
			listGroups(),
			getMemberRegistrationDetails(member.id)
		]).then(([locationItems, groupItems, details]) => {
			setLocations(locationItems);
			setGroups(groupItems.filter((group) => group.is_current && group.status.toLowerCase() === "active"));
			if (details.address) {
				setAddress({
					country: "Uganda",
					sub_region: details.address.sub_region ?? "",
					district: details.address.district ?? "",
					county: details.address.county ?? "",
					subcounty: details.address.subcounty ?? "",
					parish: details.address.parish ?? "",
					village: details.address.village ?? ""
				});
				setAddressType(details.address.address_type_code || "RESIDENTIAL");
			}
			if (details.group_assignment?.group_number) {
				setAffiliation("group");
				setGroupNumber(details.group_assignment.group_number);
			}
		}).catch((cause) => setError(cause.message)).finally(() => setLoadingDetails(false));
	}, [member.id]);
	function optionsFor(level) {
		const position = levels$1.indexOf(level);
		const parents = levels$1.slice(0, position);
		if (parents.some((parent) => !address[parent])) return [];
		return [...new Set(locations.filter((location) => parents.every((parent) => location[parent] === address[parent])).map((location) => location[level]).filter((value) => Boolean(value)))].sort();
	}
	function updateAddress(level, value) {
		const position = levels$1.indexOf(level);
		setAddress((current) => ({
			...current,
			...Object.fromEntries(levels$1.slice(position + 1).map((child) => [child, ""])),
			[level]: value
		}));
	}
	async function submit(event) {
		event.preventDefault();
		setError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		try {
			await updateMember(member.id, {
				number: member.number ?? "",
				national_id_number: optional(data, "national_id_number"),
				first_name: value("first_name"),
				last_name: value("last_name"),
				gender: optional(data, "gender"),
				nationality: optional(data, "nationality"),
				date_of_birth: value("date_of_birth"),
				deceased,
				date_of_death: deceased ? optional(data, "date_of_death") : null,
				primary_phone_number: optional(data, "primary_phone_number"),
				alternate_phone_number: optional(data, "alternate_phone_number"),
				email: optional(data, "email"),
				occupation: optional(data, "occupation"),
				level_of_education: optional(data, "level_of_education"),
				photo_url: member.photo_url ?? null,
				biometric_id: member.biometric_id ?? null,
				status: value("status"),
				is_current: member.is_current ?? true,
				updated_by: updatedBy,
				address: {
					...Object.fromEntries(levels$1.map((level) => [level, address[level] || null])),
					address_type_code: addressType
				},
				group_assignment: { group_number: affiliation === "group" ? groupNumber : "" }
			});
			onUpdated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Member update failed.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "group-create-panel member-create-panel member-edit-panel",
		children: [
			/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
				className: "eyebrow",
				children: "Member management"
			}), /* @__PURE__ */ jsx("h2", { children: "Edit member" })] }), /* @__PURE__ */ jsx(Button, {
				kind: "ghost",
				hasIconOnly: true,
				iconDescription: "Close form",
				renderIcon: Close,
				onClick: onClose
			})] }),
			/* @__PURE__ */ jsx("p", { children: "Update all details captured during member registration." }),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not update member",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs("nav", {
				className: "member-edit-nav",
				"aria-label": "Edit member sections",
				children: [
					/* @__PURE__ */ jsx("a", {
						href: "#edit-personal-information",
						children: "Personal"
					}),
					/* @__PURE__ */ jsx("a", {
						href: "#edit-contact-information",
						children: "Contact"
					}),
					/* @__PURE__ */ jsx("a", {
						href: "#edit-location-details",
						children: "Location"
					}),
					/* @__PURE__ */ jsx("a", {
						href: "#edit-account-details",
						children: "Account"
					})
				]
			}),
			/* @__PURE__ */ jsxs("form", {
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsxs("section", {
						id: "edit-personal-information",
						children: [
							/* @__PURE__ */ jsx("h3", { children: "Personal information" }),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-nin",
								name: "national_id_number",
								labelText: "National ID number",
								defaultValue: member.national_id_number ?? ""
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-first-name",
								name: "first_name",
								labelText: "First name",
								defaultValue: member.first_name,
								required: true
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-last-name",
								name: "last_name",
								labelText: "Last name",
								defaultValue: member.last_name,
								required: true
							}),
							/* @__PURE__ */ jsxs(Select, {
								id: "edit-member-gender",
								name: "gender",
								labelText: "Sex",
								defaultValue: member.gender ?? "",
								children: [
									/* @__PURE__ */ jsx(SelectItem, {
										value: "",
										text: "Select sex"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "female",
										text: "Female"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "male",
										text: "Male"
									})
								]
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-nationality",
								name: "nationality",
								labelText: "Nationality",
								defaultValue: member.nationality ?? "Ugandan",
								required: true
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-dob",
								name: "date_of_birth",
								type: "date",
								labelText: "Date of birth",
								defaultValue: member.date_of_birth?.slice(0, 10),
								required: true
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-occupation",
								name: "occupation",
								labelText: "Occupation",
								defaultValue: member.occupation ?? ""
							}),
							/* @__PURE__ */ jsxs(Select, {
								id: "edit-member-education",
								name: "level_of_education",
								labelText: "Level of education",
								defaultValue: member.level_of_education ?? "",
								children: [
									/* @__PURE__ */ jsx(SelectItem, {
										value: "",
										text: "Select level of education"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "Primary",
										text: "Primary"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "Secondary",
										text: "Secondary"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "Certificate",
										text: "Certificate"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "Diploma",
										text: "Diploma"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "Undergraduate",
										text: "Undergraduate"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "Postgraduate",
										text: "Postgraduate"
									})
								]
							})
						]
					}),
					/* @__PURE__ */ jsxs("section", {
						id: "edit-contact-information",
						children: [
							/* @__PURE__ */ jsx("h3", { children: "Contact information" }),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-phone",
								name: "primary_phone_number",
								type: "tel",
								labelText: "Primary phone number",
								defaultValue: member.primary_phone_number ?? ""
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-alt-phone",
								name: "alternate_phone_number",
								type: "tel",
								labelText: "Alternate phone number",
								defaultValue: member.alternate_phone_number ?? ""
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-email",
								name: "email",
								type: "email",
								labelText: "Email address",
								defaultValue: member.email ?? ""
							})
						]
					}),
					/* @__PURE__ */ jsxs("section", {
						id: "edit-location-details",
						children: [
							/* @__PURE__ */ jsx("h3", { children: "Affiliation and location" }),
							/* @__PURE__ */ jsxs(RadioButtonGroup, {
								legendText: "Member affiliation",
								name: "edit_member_affiliation",
								orientation: "horizontal",
								valueSelected: affiliation,
								onChange: (value) => setAffiliation(String(value)),
								children: [/* @__PURE__ */ jsx(RadioButton, {
									id: "edit-affiliation-group",
									labelText: "Group",
									value: "group"
								}), /* @__PURE__ */ jsx(RadioButton, {
									id: "edit-affiliation-household",
									labelText: "Household",
									value: "household"
								})]
							}),
							affiliation === "group" && /* @__PURE__ */ jsxs(Select, {
								id: "edit-member-group",
								labelText: "Group",
								value: groupNumber,
								onChange: (event) => setGroupNumber(event.target.value),
								required: true,
								children: [/* @__PURE__ */ jsx(SelectItem, {
									value: "",
									text: "Select group"
								}), groups.map((group) => /* @__PURE__ */ jsx(SelectItem, {
									value: group.group_number,
									text: `${group.group_name} (${group.group_number})`
								}, group.id))]
							}),
							/* @__PURE__ */ jsxs(Select, {
								id: "edit-member-address-type",
								labelText: "Address type",
								value: addressType,
								onChange: (event) => setAddressType(event.target.value),
								required: true,
								children: [
									/* @__PURE__ */ jsx(SelectItem, {
										value: "RESIDENTIAL",
										text: "Residential"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "WORK",
										text: "Work"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "POSTAL",
										text: "Postal"
									})
								]
							}),
							levels$1.slice(1).map((level, index) => {
								const label = level === "sub_region" ? "Sub-region" : level === "subcounty" ? "Subcounty" : level[0].toUpperCase() + level.slice(1);
								const options = optionsFor(level);
								return /* @__PURE__ */ jsxs(Select, {
									id: `edit-member-${level}`,
									labelText: label,
									value: address[level],
									disabled: loadingDetails || !address[levels$1[index]],
									onChange: (event) => updateAddress(level, event.target.value),
									required: level === "sub_region",
									children: [/* @__PURE__ */ jsx(SelectItem, {
										value: "",
										text: `Select ${label.toLowerCase()}`
									}), options.map((option) => /* @__PURE__ */ jsx(SelectItem, {
										value: option,
										text: option
									}, option))]
								}, level);
							})
						]
					}),
					/* @__PURE__ */ jsxs("section", {
						id: "edit-account-details",
						children: [
							/* @__PURE__ */ jsx("h3", { children: "Account details" }),
							/* @__PURE__ */ jsxs(Select, {
								id: "edit-member-status",
								name: "status",
								labelText: "Status",
								defaultValue: member.status,
								children: [
									/* @__PURE__ */ jsx(SelectItem, {
										value: "active",
										text: "Active"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "pending",
										text: "Pending"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "inactive",
										text: "Inactive"
									})
								]
							}),
							/* @__PURE__ */ jsx(Checkbox, {
								id: "edit-member-deceased",
								labelText: "Member is deceased",
								checked: deceased,
								onChange: (_, data) => setDeceased(data.checked)
							}),
							deceased && /* @__PURE__ */ jsx(TextInput, {
								id: "edit-member-date-of-death",
								name: "date_of_death",
								type: "date",
								labelText: "Date of death",
								defaultValue: member.date_of_death?.slice(0, 10) ?? ""
							}),
							onEditEnrollment && /* @__PURE__ */ jsx(Button, {
								type: "button",
								kind: "tertiary",
								onClick: onEditEnrollment,
								children: "Edit package enrollment"
							})
						]
					}),
					/* @__PURE__ */ jsxs("footer", {
						className: "member-edit-actions",
						children: [onAddDependant && /* @__PURE__ */ jsx(Button, {
							type: "button",
							kind: "tertiary",
							renderIcon: UserFollow,
							onClick: onAddDependant,
							children: "Add dependant"
						}), /* @__PURE__ */ jsx(Button, {
							type: "submit",
							renderIcon: Save,
							disabled: saving || loadingDetails,
							children: saving ? "Saving…" : "Save changes"
						})]
					})
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/OrganisationCreatePanel.tsx
var levels = [
	"country",
	"sub_region",
	"district",
	"county",
	"subcounty",
	"parish",
	"village"
];
var emptyAddress = () => ({
	...Object.fromEntries(levels.map((level) => [level, ""])),
	country: "Uganda"
});
function OrganisationCreatePanel({ createdBy, onClose, onCreated }) {
	const [types, setTypes] = useState([]);
	const [parents, setParents] = useState([]);
	const [locations, setLocations] = useState([]);
	const [loadingTypes, setLoadingTypes] = useState(true);
	const [loadingParents, setLoadingParents] = useState(true);
	const [loadingLocations, setLoadingLocations] = useState(true);
	const [address, setAddress] = useState(emptyAddress);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [activeSection, setActiveSection] = useState("organisation-information");
	useEffect(() => {
		listOrganisationTypes().then(setTypes).catch((cause) => setError(cause.message)).finally(() => setLoadingTypes(false));
		listOrganisationPage(1, 100).then((result) => setParents(result.items)).catch((cause) => setError(cause.message)).finally(() => setLoadingParents(false));
		listLocations().then(setLocations).catch((cause) => setError(cause.message)).finally(() => setLoadingLocations(false));
	}, []);
	function optionsFor(level) {
		const position = levels.indexOf(level);
		const ancestors = levels.slice(0, position);
		if (ancestors.some((parent) => !address[parent])) return [];
		return [...new Set(locations.filter((location) => ancestors.every((parent) => String(location[parent] ?? "").toLowerCase() === address[parent].toLowerCase())).map((location) => location[level]).filter((value) => Boolean(value)))].sort();
	}
	function updateAddress(level, value) {
		const position = levels.indexOf(level);
		setAddress((current) => ({
			...current,
			...Object.fromEntries(levels.slice(position + 1).map((child) => [child, ""])),
			[level]: value
		}));
	}
	function selectedLocationID() {
		const selected = levels.filter((level) => address[level]);
		return locations.find((location) => selected.every((level) => String(location[level] ?? "").toLowerCase() === address[level].toLowerCase()))?.id ?? null;
	}
	async function submit(event) {
		event.preventDefault();
		setError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const optionalID = (key) => value(key) ? Number(value(key)) : null;
		try {
			await registerOrganisation({
				code: value("code"),
				name: value("name"),
				type_id: Number(value("type_id")),
				parent: optionalID("parent"),
				location: selectedLocationID(),
				registration_number: value("registration_number") || null,
				tax_identification_number: value("tax_identification_number") || null,
				phone_number: value("phone_number") || null,
				email: value("email") || null,
				registration_date: value("registration_date") || null,
				created_by: createdBy
			});
			onCreated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Facility registration failed.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel entity-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " Facility management " }),
				title: /* @__PURE__ */ jsx(Fragment, { children: " Add Facility " }),
				description: /* @__PURE__ */ jsx(Fragment, { children: " Capture facilities, contact, registration, and Uganda location information. " }),
				onClose
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not add organisation",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " entity-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsx(FormNavigation, {
						steps: [
							["organisation-information", "Facility information"],
							["organisation-contact", "Contact information"],
							["organisation-location", "Location"],
							["organisation-registration", "Registration"]
						],
						activeSection,
						onSelect: setActiveSection,
						label: "Organisation form sections"
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							/* @__PURE__ */ jsx(FormSection, {
								id: "organisation-information",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Facility information " }),
								icon: /* @__PURE__ */ jsx(Folder, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "organisation-code",
											name: "code",
											labelText: "Organisation code",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "organisation-name",
											name: "name",
											labelText: "Organisation name",
											required: true
										}),
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "organisation-type",
											name: "type_id",
											labelText: "Organisation type",
											disabled: loadingTypes,
											required: true,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingTypes ? "Loading types…" : "Select organisation type"
											}), types.map((type) => /* @__PURE__ */ jsx(SelectItem, {
												value: String(type.id),
												text: type.name
											}, type.id))]
										}),
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "organisation-parent",
											name: "parent",
											labelText: "Parent organisation",
											disabled: loadingParents,
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingParents ? "Loading organisations…" : "No parent organisation"
											}), parents.map((parent) => /* @__PURE__ */ jsx(SelectItem, {
												value: String(parent.id),
												text: parent.name
											}, parent.id))]
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "organisation-contact",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Contact information " }),
								icon: /* @__PURE__ */ jsx(Phone, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "organisation-phone",
										name: "phone_number",
										type: "tel",
										labelText: "Phone number"
									}), /* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "organisation-email",
										name: "email",
										type: "email",
										labelText: "Email address"
									})]
								})
							}),
							/* @__PURE__ */ jsxs("section", {
								className: "member-form-section",
								id: "organisation-location",
								children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("span", { children: /* @__PURE__ */ jsx(Location, { size: 19 }) }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", { children: "Location" }), /* @__PURE__ */ jsx("small", { children: "Uganda" })] })] }), /* @__PURE__ */ jsx("div", {
									className: "member-section-grid",
									children: levels.slice(1).map((level, index) => {
										const label = level === "sub_region" ? "Sub-region" : level === "subcounty" ? "Subcounty" : level[0].toUpperCase() + level.slice(1);
										return /* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: `organisation-${level}`,
											labelText: label,
											value: address[level],
											disabled: loadingLocations || !address[levels[index]],
											onChange: (event) => updateAddress(level, event.target.value),
											children: [/* @__PURE__ */ jsx(SelectItem, {
												value: "",
												text: loadingLocations ? "Loading locations…" : `Select ${label.toLowerCase()}`
											}), optionsFor(level).map((option) => /* @__PURE__ */ jsx(SelectItem, {
												value: option,
												text: option
											}, option))]
										}, level);
									})
								})]
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "organisation-registration",
								title: "Registration information",
								icon: /* @__PURE__ */ jsx(Information, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "organisation-registration-number",
											name: "registration_number",
											labelText: "Registration number"
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "organisation-tin",
											name: "tax_identification_number",
											labelText: "Tax identification number"
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "organisation-registration-date",
											name: "registration_date",
											type: "date",
											labelText: "Registration date"
										})
									]
								})
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "secondary",
						onClick: onClose,
						children: "Cancel"
					}), /* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: ArrowRight,
						disabled: saving || loadingTypes || types.length === 0,
						children: saving ? "Registering…" : "Register facility"
					})] })
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/SchemePackagesPanel.tsx
function SchemePackagesPanel({ schemeID, refreshKey }) {
	const [packages, setPackages] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError("");
		listPolicies().then((items) => {
			if (!cancelled) setPackages(items.filter((item) => item.scheme_id === schemeID));
		}).catch((cause) => {
			if (!cancelled) setError(cause.message);
		}).finally(() => {
			if (!cancelled) setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [
		schemeID,
		refreshKey,
		revision
	]);
	return /* @__PURE__ */ jsxs("section", {
		className: "member-dependants",
		children: [/* @__PURE__ */ jsxs("header", { children: [
			/* @__PURE__ */ jsx(Security, { size: 18 }),
			/* @__PURE__ */ jsx("h3", { children: "Packages" }),
			/* @__PURE__ */ jsx("span", { children: loading || error ? "—" : packages.length })
		] }), loading ? /* @__PURE__ */ jsx(InlineLoading, { description: "Loading packages…" }) : error ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("p", {
			className: "dependants-error",
			role: "alert",
			children: error
		}), /* @__PURE__ */ jsx(Button, {
			kind: "ghost",
			size: "sm",
			onClick: () => setRevision((value) => value + 1),
			children: "Retry"
		})] }) : packages.length ? /* @__PURE__ */ jsx("div", {
			className: "dependants-table-wrap",
			children: /* @__PURE__ */ jsxs("table", { children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [/* @__PURE__ */ jsx("th", { children: "Package" }), /* @__PURE__ */ jsx("th", { children: "Premium (UGX)" })] }) }), /* @__PURE__ */ jsx("tbody", { children: packages.map((item) => /* @__PURE__ */ jsxs("tr", { children: [/* @__PURE__ */ jsxs("td", { children: [/* @__PURE__ */ jsx("strong", { children: item.name }), /* @__PURE__ */ jsx("small", { children: item.policy_code })] }), /* @__PURE__ */ jsx("td", { children: item.premiums?.map((premium) => `${premium.premium_amount.toLocaleString("en-UG", {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			})} / ${premium.payment_frequency.toLowerCase().replaceAll("_", "-")}`).join("; ") || "Not configured" })] }, item.id)) })] })
		}) : /* @__PURE__ */ jsx("p", { children: "No packages have been added to this scheme." })]
	});
}
//#endregion
//#region src/components/admin/OrganisationHierarchyPicker.tsx
function OrganisationHierarchyPicker({ units, selectedID, onSelect, loading, error, onRetry }) {
	const panelID = useId();
	const pickerRef = useRef(null);
	const [expanded, setExpanded] = useState(/* @__PURE__ */ new Set());
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	useEffect(() => {
		if (!open) return;
		function closeOutside(event) {
			if (event.target instanceof Node && !pickerRef.current?.contains(event.target)) setOpen(false);
		}
		document.addEventListener("pointerdown", closeOutside, true);
		document.addEventListener("focusin", closeOutside);
		return () => {
			document.removeEventListener("pointerdown", closeOutside, true);
			document.removeEventListener("focusin", closeOutside);
		};
	}, [open]);
	const { roots, children, byID, visible } = useMemo(() => {
		const byID = new Map(units.map((unit) => [unit.id, unit]));
		const children = /* @__PURE__ */ new Map();
		const roots = [];
		for (const unit of units) if (unit.parent_id == null || !byID.has(unit.parent_id)) roots.push(unit);
		else {
			const siblings = children.get(unit.parent_id) ?? [];
			siblings.push(unit);
			children.set(unit.parent_id, siblings);
		}
		const visible = /* @__PURE__ */ new Set();
		const term = query.trim().toLocaleLowerCase();
		for (const unit of units) if (!term || unit.org_unit_name.toLocaleLowerCase().includes(term)) {
			let current = unit;
			const visited = /* @__PURE__ */ new Set();
			while (current && !visited.has(current.id)) {
				visited.add(current.id);
				visible.add(current.id);
				current = current.parent_id == null ? void 0 : byID.get(current.parent_id);
			}
		}
		return {
			roots,
			children,
			byID,
			visible
		};
	}, [units, query]);
	const selected = selectedID == null ? void 0 : byID.get(selectedID);
	function toggle(id, isExpanded) {
		setExpanded((previous) => {
			const next = new Set(previous);
			if (isExpanded) next.delete(id);
			else next.add(id);
			return next;
		});
	}
	function togglePicker() {
		if (!open) {
			setQuery("");
			const path = /* @__PURE__ */ new Set();
			let parent = selected?.parent_id;
			while (parent != null && !path.has(parent)) {
				path.add(parent);
				parent = byID.get(parent)?.parent_id;
			}
			setExpanded((previous) => /* @__PURE__ */ new Set([...previous, ...path]));
		}
		setOpen(!open);
	}
	function branch(unit, ancestors, depth = 0) {
		if (ancestors.has(unit.id) || !visible.has(unit.id)) return null;
		const path = new Set(ancestors).add(unit.id);
		const descendants = (children.get(unit.id) ?? []).filter((child) => !path.has(child.id) && visible.has(child.id));
		const isExpanded = query.trim() !== "" || expanded.has(unit.id);
		return /* @__PURE__ */ jsxs("li", { children: [/* @__PURE__ */ jsxs("div", {
			className: `organisation-hierarchy-row${selectedID === unit.id ? " is-selected" : ""}`,
			style: { paddingLeft: `${12 + depth * 20}px` },
			children: [descendants.length > 0 ? /* @__PURE__ */ jsx("button", {
				type: "button",
				className: "organisation-hierarchy-toggle",
				"aria-label": `${isExpanded ? "Collapse" : "Expand"} ${unit.org_unit_name}`,
				"aria-expanded": isExpanded,
				disabled: !!query.trim(),
				onClick: () => toggle(unit.id, isExpanded),
				children: /* @__PURE__ */ jsx("span", {
					"aria-hidden": "true",
					children: isExpanded ? "▾" : "▸"
				})
			}) : /* @__PURE__ */ jsx("span", { className: "organisation-hierarchy-leaf" }), /* @__PURE__ */ jsxs("label", { children: [/* @__PURE__ */ jsx("input", {
				type: "checkbox",
				checked: selectedID === unit.id,
				onChange: () => onSelect(selectedID === unit.id ? null : unit.id)
			}), /* @__PURE__ */ jsx("span", { children: unit.org_unit_name })] })]
		}), descendants.length > 0 && isExpanded && /* @__PURE__ */ jsx("ul", { children: descendants.map((child) => branch(child, path, depth + 1)) })] }, unit.id);
	}
	return /* @__PURE__ */ jsxs("fieldset", {
		ref: pickerRef,
		className: "organisation-hierarchy-picker",
		onKeyDown: (event) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				setOpen(false);
			}
		},
		children: [
			/* @__PURE__ */ jsx("legend", { children: "Facility" }),
			/* @__PURE__ */ jsxs("button", {
				type: "button",
				className: "organisation-hierarchy-heading",
				"aria-expanded": open,
				"aria-controls": panelID,
				onClick: togglePicker,
				children: [/* @__PURE__ */ jsx("span", { children: selected?.org_unit_name ?? "Select organisation" }), /* @__PURE__ */ jsx("span", {
					"aria-hidden": "true",
					children: open ? "▴" : "▾"
				})]
			}),
			open && /* @__PURE__ */ jsxs("div", {
				id: panelID,
				className: "organisation-hierarchy-panel",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "organisation-hierarchy-search",
					children: [/* @__PURE__ */ jsx(Search$1, {
						size: 20,
						"aria-hidden": "true"
					}), /* @__PURE__ */ jsx("input", {
						type: "search",
						"aria-label": "Search organisations",
						placeholder: "Search...",
						value: query,
						onChange: (event) => setQuery(event.target.value),
						onKeyDown: (event) => {
							if (event.key === "Enter") event.preventDefault();
						}
					})]
				}), /* @__PURE__ */ jsx("div", {
					className: "organisation-hierarchy-scroll",
					"aria-label": "Organisation hierarchy",
					children: loading ? /* @__PURE__ */ jsx("p", {
						role: "status",
						children: "Loading organisation hierarchy…"
					}) : error ? /* @__PURE__ */ jsxs("div", {
						role: "alert",
						children: [/* @__PURE__ */ jsx("p", { children: error }), /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: onRetry,
							children: "Retry"
						})]
					}) : roots.length === 0 ? /* @__PURE__ */ jsx("p", {
						role: "status",
						children: units.length ? "The organisation hierarchy has no valid root. Check its parent links." : "No active organisations are available in your scope. An administrator must assign your account to an organisation."
					}) : visible.size === 0 ? /* @__PURE__ */ jsx("p", {
						role: "status",
						children: "No organisations match your search."
					}) : /* @__PURE__ */ jsx("ul", {
						className: "organisation-hierarchy-tree",
						children: roots.map((unit) => branch(unit, /* @__PURE__ */ new Set()))
					})
				})]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "organisation-hierarchy-help",
				children: "Select a facility."
			})
		]
	});
}
//#endregion
//#region src/api/users.ts
function listUsers() {
	return getJSON("/api/v1/users");
}
function listRoles() {
	return getJSON("/api/v1/roles");
}
function createUser(payload) {
	return getJSON("/api/v1/users", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function updateUser(uuid, payload) {
	return getJSON(`/api/v1/users/${uuid}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload)
	});
}
function replaceUserRoles(uuid, roleNames, assignedBy) {
	return getJSON(`/api/v1/users/${uuid}/roles`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			role_names: roleNames,
			assigned_by: assignedBy
		})
	});
}
function listAccessibleOrganisationUnits() {
	return getJSON("/api/v1/organisation-units");
}
function listSchemeOrganisationUnits() {
	return getJSON("/api/v1/schemes/organisation-units");
}
//#endregion
//#region src/components/admin/SchemeCreatePanel.tsx
function SchemeCreatePanel({ createdBy, onClose, onCreated, initial }) {
	const [organisations, setOrganisations] = useState([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [activeSection, setActiveSection] = useState("scheme-information");
	const [selectedUnit, setSelectedUnit] = useState(initial?.organisation_id ?? null);
	const [isActive, setIsActive] = useState(initial?.is_active ?? true);
	const [unitsError, setUnitsError] = useState("");
	const loadUnits = useCallback(async () => {
		setLoading(true);
		setUnitsError("");
		try {
			const units = await listSchemeOrganisationUnits();
			setOrganisations(units);
			const ids = new Set(units.map((unit) => unit.id));
			const roots = units.filter((unit) => unit.parent_id == null || !ids.has(unit.parent_id));
			const defaultUnit = roots.length === 1 && roots[0].hierarchy_level === 6 ? roots[0].id : null;
			setSelectedUnit((selected) => units.some((unit) => unit.id === selected) ? selected : defaultUnit);
		} catch (cause) {
			setOrganisations([]);
			setSelectedUnit(null);
			setUnitsError(cause instanceof Error ? cause.message : "Could not load organisations.");
		} finally {
			setLoading(false);
		}
	}, []);
	useEffect(() => {
		loadUnits();
	}, [loadUnits]);
	async function submit(event) {
		event.preventDefault();
		if (saving) return;
		setError("");
		if (loading || unitsError || selectedUnit == null || !organisations.some((unit) => unit.id === selectedUnit)) {
			setError("Select an available facility before saving the scheme.");
			return;
		}
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		try {
			await (initial ? (payload) => updateScheme(initial.id, payload) : registerScheme)({
				organisation_unit_id: selectedUnit,
				scheme_code: value("scheme_code"),
				name: value("name"),
				scheme_type: value("scheme_type"),
				description: value("description") || null,
				registration_number: value("registration_number") || null,
				...initial ? {
					start_date: initial.start_date?.slice(0, 10) ?? null,
					end_date: initial.end_date?.slice(0, 10) ?? null
				} : {},
				status: initial ? value("status") : "ACTIVE",
				is_active: isActive,
				created_by: createdBy
			});
			onCreated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not save scheme.");
		} finally {
			setSaving(false);
		}
	}
	const unitIDs = new Set(organisations.map((unit) => unit.id));
	const roots = organisations.filter((unit) => unit.parent_id == null || !unitIDs.has(unit.parent_id));
	const assignedFacility = !loading && !unitsError && roots.length === 1 && roots[0].hierarchy_level === 6 && selectedUnit === roots[0].id ? roots[0] : null;
	const showFacilityPicker = !loading && !unitsError && !assignedFacility;
	const steps = [...showFacilityPicker ? [["scheme-facility", "Facility"]] : [], ["scheme-information", "Scheme information"]];
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel entity-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " Scheme management " }),
				title: initial ? "Edit scheme" : "Register scheme",
				description: assignedFacility ? "Capture scheme information." : "Capture facility and scheme information.",
				onClose,
				busy: saving
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not save scheme",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " entity-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsx(FormNavigation, {
						steps,
						activeSection: !showFacilityPicker && activeSection === "scheme-facility" ? "scheme-information" : activeSection,
						onSelect: setActiveSection,
						label: "Scheme form sections"
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							loading && /* @__PURE__ */ jsx(InlineLoading, { description: "Loading assigned facility…" }),
							unitsError && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(InlineNotification, {
								kind: "error",
								lowContrast: true,
								title: "Could not load facilities",
								subtitle: unitsError,
								hideCloseButton: true
							}), /* @__PURE__ */ jsx(Button, {
								kind: "ghost",
								size: "sm",
								onClick: loadUnits,
								children: "Retry"
							})] }),
							showFacilityPicker && /* @__PURE__ */ jsx(FormSection, {
								id: "scheme-facility",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Facility " }),
								icon: /* @__PURE__ */ jsx(Hospital, { size: 19 }),
								children: /* @__PURE__ */ jsx("div", {
									className: "member-section-grid",
									children: /* @__PURE__ */ jsx(OrganisationHierarchyPicker, {
										units: organisations,
										selectedID: selectedUnit,
										onSelect: setSelectedUnit,
										loading,
										error: unitsError,
										onRetry: loadUnits
									})
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "scheme-information",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Scheme information " }),
								icon: /* @__PURE__ */ jsx(Plan, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "scheme-code",
											name: "scheme_code",
											defaultValue: initial?.scheme_code ?? "",
											labelText: "Scheme code",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "scheme-name",
											name: "name",
											defaultValue: initial?.name ?? "",
											labelText: "Scheme name",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "scheme-type",
											name: "scheme_type",
											defaultValue: initial?.scheme_type ?? "",
											labelText: "Scheme type",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "scheme-registration-number",
											name: "registration_number",
											defaultValue: initial?.registration_number ?? "",
											labelText: "Registration number"
										}),
										/* @__PURE__ */ jsx(TextArea, {
											id: "scheme-description",
											name: "description",
											defaultValue: initial?.description ?? "",
											labelText: "Description",
											rows: 3
										}),
										initial && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "scheme-status",
											name: "status",
											labelText: "Status",
											defaultValue: initial.status,
											children: [
												/* @__PURE__ */ jsx(SelectItem, {
													value: "ACTIVE",
													text: "Active"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "PENDING",
													text: "Pending"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "INACTIVE",
													text: "Inactive"
												}),
												![
													"ACTIVE",
													"PENDING",
													"INACTIVE"
												].includes(initial.status) && /* @__PURE__ */ jsx(SelectItem, {
													value: initial.status,
													text: initial.status
												})
											]
										}), /* @__PURE__ */ jsx(Checkbox, {
											id: "scheme-active",
											labelText: "Scheme is active",
											checked: isActive,
											onChange: (_, { checked }) => setIsActive(checked)
										})] })
									]
								})
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "secondary",
						disabled: saving,
						onClick: onClose,
						children: "Cancel"
					}), /* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: ArrowRight,
						disabled: saving || loading || !!unitsError || selectedUnit == null,
						children: saving ? "Saving…" : initial ? "Save changes" : "Register scheme"
					})] })
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/PolicyMemberEnrollPanel.tsx
function PolicyMemberEnrollPanel({ member, createdBy, onClose, onEnrolled }) {
	const [policies, setPolicies] = useState([]);
	const [relationshipTypes, setRelationshipTypes] = useState([]);
	const [principal, setPrincipal] = useState(false);
	const [selectedPolicy, setSelectedPolicy] = useState("");
	const [principals, setPrincipals] = useState([]);
	const [loadingPrincipals, setLoadingPrincipals] = useState(false);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => {
		Promise.all([listEnrollmentPolicies(), listRelationshipTypes()]).then(([policyItems, typeItems]) => {
			setPolicies(policyItems.filter((item) => item.status.toLowerCase() === "active"));
			setRelationshipTypes(typeItems);
		}).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}, []);
	function choosePolicy(policyID) {
		setSelectedPolicy(policyID);
		setPrincipals([]);
		if (!policyID) return;
		setLoadingPrincipals(true);
		listPolicyPrincipals(Number(policyID)).then(setPrincipals).catch((cause) => setError(cause.message)).finally(() => setLoadingPrincipals(false));
	}
	async function submit(event) {
		event.preventDefault();
		setError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const effectiveDate = value("effective_date");
		const expiryDate = value("expiry_date");
		if (expiryDate && expiryDate < effectiveDate) {
			setError("Expiry date cannot precede effective date.");
			setSaving(false);
			return;
		}
		try {
			await enrollPolicyMember({
				...principal ? { payment: enrollmentPayment(data) } : {},
				member_id: member.id,
				policy_id: Number(value("policy_id")),
				relationship_type: principal ? null : Number(value("relationship_type")),
				principal_policy_member_id: principal ? null : Number(value("principal_policy_member_id")),
				is_principal: principal,
				effective_date: effectiveDate,
				expiry_date: expiryDate || null,
				status: "active",
				created_by: createdBy
			});
			onEnrolled();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Member enrollment failed.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "group-create-panel",
		children: [
			/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
				className: "eyebrow",
				children: "Package enrollment"
			}), /* @__PURE__ */ jsx("h2", { children: "Enroll member" })] }), /* @__PURE__ */ jsx(Button, {
				kind: "ghost",
				hasIconOnly: true,
				iconDescription: "Close form",
				renderIcon: Close,
				onClick: onClose
			})] }),
			/* @__PURE__ */ jsxs("p", { children: [
				"Enroll ",
				/* @__PURE__ */ jsxs("strong", { children: [
					member.first_name,
					" ",
					member.last_name
				] }),
				" in a package."
			] }),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not enroll member",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs("form", {
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsx(Checkbox, {
						id: "enrollment-principal",
						labelText: "Principal package member",
						checked: principal,
						onChange: (_, data) => setPrincipal(data.checked)
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-section-grid enrollment-payment-grid",
						children: [
							/* @__PURE__ */ jsxs(Select, {
								id: "enrollment-policy",
								name: "policy_id",
								labelText: "Package",
								disabled: loading,
								value: selectedPolicy,
								onChange: (event) => choosePolicy(event.target.value),
								required: true,
								children: [/* @__PURE__ */ jsx(SelectItem, {
									value: "",
									text: loading ? "Loading packages…" : "Select package"
								}), policies.map((item) => /* @__PURE__ */ jsx(SelectItem, {
									value: String(item.id),
									text: `${item.policy_code} — ${item.name}`
								}, item.id))]
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "enrollment-effective-date",
								name: "effective_date",
								type: "date",
								labelText: "Start date",
								defaultValue: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
								readOnly: true,
								required: true
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "enrollment-expiry-date",
								name: "expiry_date",
								type: "date",
								labelText: "End date"
							})
						]
					}),
					principal && /* @__PURE__ */ jsx(EnrollmentPaymentFields, {
						policyID: selectedPolicy,
						payer: `${member.first_name} ${member.last_name}`
					}),
					!principal && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs(Select, {
						id: "enrollment-principal-member",
						name: "principal_policy_member_id",
						labelText: "Principal member",
						disabled: !selectedPolicy || loadingPrincipals,
						required: true,
						children: [/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: loadingPrincipals ? "Loading principal members…" : principals.length ? "Select principal member" : "No principal member enrolled in this package"
						}), principals.map((item) => /* @__PURE__ */ jsx(SelectItem, {
							value: String(item.policy_member_id),
							text: `${item.member_name}${item.member_number ? ` (${item.member_number})` : ""}`
						}, item.policy_member_id))]
					}), /* @__PURE__ */ jsxs(Select, {
						id: "enrollment-relationship",
						name: "relationship_type",
						labelText: "Relationship to principal",
						required: true,
						children: [/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: "Select relationship type"
						}), relationshipTypes.map((item) => /* @__PURE__ */ jsx(SelectItem, {
							value: String(item.id),
							text: `${item.code} — ${item.description}`
						}, item.id))]
					})] }),
					/* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: UserFollow,
						disabled: saving || loading || policies.length === 0 || !principal && selectedPolicy !== "" && principals.length === 0,
						children: saving ? "Enrolling…" : "Enroll member"
					})
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/PolicyMemberEditPanel.tsx
var today$2 = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
function PolicyMemberEditPanel({ member, updatedBy, onClose, onUpdated }) {
	const [enrollments, setEnrollments] = useState([]);
	const [policies, setPolicies] = useState([]);
	const [relationshipTypes, setRelationshipTypes] = useState([]);
	const [selected, setSelected] = useState(null);
	const [creating, setCreating] = useState(true);
	const [selectedPolicy, setSelectedPolicy] = useState("");
	const [principal, setPrincipal] = useState(false);
	const [principals, setPrincipals] = useState([]);
	const [loadingPrincipals, setLoadingPrincipals] = useState(false);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => {
		Promise.all([
			listMemberPolicyEnrollments(member.id),
			listEnrollmentPolicies(),
			listRelationshipTypes()
		]).then(([enrollmentItems, policyItems, typeItems]) => {
			setEnrollments(enrollmentItems);
			setPolicies(policyItems);
			setRelationshipTypes(typeItems);
		}).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}, [member.id]);
	function loadPrincipals(policyID) {
		setPrincipals([]);
		if (policyID <= 0) return;
		setLoadingPrincipals(true);
		listPolicyPrincipals(policyID).then(setPrincipals).catch((cause) => setError(cause.message)).finally(() => setLoadingPrincipals(false));
	}
	function chooseEnrollment(value) {
		if (value === "new") {
			setCreating(true);
			setSelected(null);
			setSelectedPolicy("");
			setPrincipal(false);
			setPrincipals([]);
			return;
		}
		const item = enrollments.find((entry) => entry.id === Number(value)) ?? null;
		setCreating(false);
		setSelected(item);
		if (!item) return;
		setPrincipal(item.is_principal);
		setSelectedPolicy(String(item.policy_id));
		loadPrincipals(item.policy_id);
	}
	function choosePolicy(id) {
		setSelectedPolicy(id);
		loadPrincipals(Number(id));
	}
	async function submit(event) {
		event.preventDefault();
		setError("");
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const effectiveDate = value("effective_date");
		const expiryDate = value("expiry_date");
		if (expiryDate && expiryDate < effectiveDate) {
			setError("Expiry date cannot precede effective date.");
			return;
		}
		setSaving(true);
		const enrollment = {
			policy_id: Number(value("policy_id")),
			relationship_type: principal ? null : Number(value("relationship_type")),
			principal_policy_member_id: principal ? null : Number(value("principal_policy_member_id")),
			is_principal: principal,
			effective_date: effectiveDate,
			expiry_date: expiryDate || null,
			status: value("status")
		};
		try {
			if (creating) await enrollPolicyMember({
				...enrollment,
				...principal ? { payment: enrollmentPayment(data) } : {},
				member_id: member.id,
				created_by: updatedBy
			});
			else if (selected) await updatePolicyMember(selected.id, {
				...enrollment,
				updated_by: updatedBy
			});
			onUpdated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : creating ? "Member enrollment failed." : "Enrollment update failed.");
		} finally {
			setSaving(false);
		}
	}
	async function deleteEnrollment() {
		if (!selected || saving || !window.confirm("Delete this enrollment? Its record will be retained in the database.")) return;
		setSaving(true);
		setError("");
		try {
			await deleteRecord("policy-members", selected.id);
			onUpdated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not delete enrollment.");
		} finally {
			setSaving(false);
		}
	}
	const selectablePrincipals = principals.filter((item) => item.member_id !== member.id);
	const formKey = creating ? "new" : String(selected?.id ?? "none");
	return /* @__PURE__ */ jsxs("div", {
		className: "group-create-panel enrollment-manage-panel",
		children: [
			/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
				className: "eyebrow",
				children: "Package enrollment"
			}), /* @__PURE__ */ jsx("h2", { children: "Manage enrollment" })] }), /* @__PURE__ */ jsx(Button, {
				kind: "ghost",
				hasIconOnly: true,
				iconDescription: "Close form",
				renderIcon: Close,
				onClick: onClose
			})] }),
			/* @__PURE__ */ jsxs("p", { children: [
				"Enroll ",
				/* @__PURE__ */ jsxs("strong", { children: [
					member.first_name,
					" ",
					member.last_name
				] }),
				" or update an existing package enrollment."
			] }),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not save enrollment",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(Select, {
				id: "edit-enrollment-record",
				labelText: "Action or existing enrollment",
				disabled: loading,
				value: creating ? "new" : String(selected?.id ?? ""),
				onChange: (event) => chooseEnrollment(event.target.value),
				children: [/* @__PURE__ */ jsx(SelectItem, {
					value: "new",
					text: "Create a new enrollment"
				}), enrollments.map((item) => /* @__PURE__ */ jsx(SelectItem, {
					value: String(item.id),
					text: `Edit: ${item.policy_code} — ${item.scheme_name}`
				}, item.id))]
			}),
			/* @__PURE__ */ jsxs("form", {
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsx(Checkbox, {
						id: "edit-enrollment-principal",
						labelText: "Principal package member",
						checked: principal,
						onChange: (_, data) => setPrincipal(data.checked)
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-section-grid enrollment-payment-grid",
						children: [
							/* @__PURE__ */ jsxs(Select, {
								id: "edit-enrollment-policy",
								name: "policy_id",
								labelText: "Package",
								disabled: loading,
								value: selectedPolicy,
								onChange: (event) => choosePolicy(event.target.value),
								required: true,
								children: [/* @__PURE__ */ jsx(SelectItem, {
									value: "",
									text: loading ? "Loading packages…" : "Select package"
								}), policies.map((item) => /* @__PURE__ */ jsx(SelectItem, {
									value: String(item.id),
									text: `${item.policy_code} — ${item.name}`
								}, item.id))]
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-enrollment-effective-date",
								name: "effective_date",
								type: "date",
								labelText: "Start date",
								defaultValue: selected?.effective_date.slice(0, 10) ?? today$2,
								readOnly: true,
								required: true
							}),
							/* @__PURE__ */ jsx(TextInput, {
								id: "edit-enrollment-expiry-date",
								name: "expiry_date",
								type: "date",
								labelText: "End date",
								defaultValue: selected?.expiry_date?.slice(0, 10) ?? ""
							})
						]
					}),
					creating && principal && /* @__PURE__ */ jsx(EnrollmentPaymentFields, {
						policyID: selectedPolicy,
						payer: `${member.first_name} ${member.last_name}`
					}),
					!principal && /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs(Select, {
						id: "edit-enrollment-principal-member",
						name: "principal_policy_member_id",
						labelText: "Principal member",
						disabled: !selectedPolicy || loadingPrincipals,
						defaultValue: selected?.principal_policy_member_id ? String(selected.principal_policy_member_id) : "",
						required: true,
						children: [/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: loadingPrincipals ? "Loading principal members…" : selectablePrincipals.length ? "Select principal member" : "No principal member enrolled in this package"
						}), selectablePrincipals.map((item) => /* @__PURE__ */ jsx(SelectItem, {
							value: String(item.policy_member_id),
							text: `${item.member_name}${item.member_number ? ` (${item.member_number})` : ""}`
						}, item.policy_member_id))]
					}), /* @__PURE__ */ jsxs(Select, {
						id: "edit-enrollment-relationship",
						name: "relationship_type",
						labelText: "Relationship to principal",
						defaultValue: selected?.relationship_type ? String(selected.relationship_type) : "",
						required: true,
						children: [/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: "Select relationship type"
						}), relationshipTypes.map((item) => /* @__PURE__ */ jsx(SelectItem, {
							value: String(item.id),
							text: `${item.code} — ${item.description}`
						}, item.id))]
					})] }),
					/* @__PURE__ */ jsxs(Select, {
						id: "edit-enrollment-status",
						name: "status",
						labelText: "Status",
						defaultValue: selected?.status ?? "active",
						required: true,
						children: [
							/* @__PURE__ */ jsx(SelectItem, {
								value: "active",
								text: "Active"
							}),
							/* @__PURE__ */ jsx(SelectItem, {
								value: "inactive",
								text: "Inactive"
							}),
							/* @__PURE__ */ jsx(SelectItem, {
								value: "suspended",
								text: "Suspended"
							})
						]
					}),
					!creating && selected?.is_principal && /* @__PURE__ */ jsx(TextInput, {
						id: "enrollment-covered-dependants",
						labelText: "Dependants covered",
						value: String(selected.dependants_covered ?? 0),
						readOnly: true
					}),
					!creating && selected && /* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "danger--ghost",
						disabled: saving,
						onClick: () => void deleteEnrollment(),
						children: "Delete enrollment"
					}),
					/* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: creating ? UserFollow : Save,
						disabled: saving || loading || !selectedPolicy || !principal && (loadingPrincipals || selectablePrincipals.length === 0),
						children: saving ? "Saving…" : creating ? "Enroll member" : "Save enrollment"
					})
				]
			}, formKey)
		]
	});
}
//#endregion
//#region src/components/admin/MemberDependantsPanel.tsx
function MemberDependantsPanel({ memberID }) {
	const [dependants, setDependants] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	useEffect(() => {
		setLoading(true);
		setError("");
		listMemberDependants(memberID).then(setDependants).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}, [memberID]);
	const sentenceCase = (value) => value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "Not specified";
	return /* @__PURE__ */ jsxs("section", {
		className: "member-dependants",
		children: [/* @__PURE__ */ jsxs("header", { children: [
			/* @__PURE__ */ jsx(UserFollow, { size: 18 }),
			/* @__PURE__ */ jsx("h3", { children: "Dependants" }),
			/* @__PURE__ */ jsx("span", { children: dependants.length })
		] }), loading ? /* @__PURE__ */ jsx(InlineLoading, { description: "Loading dependants…" }) : error ? /* @__PURE__ */ jsx("p", {
			className: "dependants-error",
			children: error
		}) : dependants.length ? /* @__PURE__ */ jsx("div", {
			className: "dependants-table-wrap",
			children: /* @__PURE__ */ jsxs("table", { children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
				/* @__PURE__ */ jsx("th", { children: "Member" }),
				/* @__PURE__ */ jsx("th", { children: "Relationship" }),
				/* @__PURE__ */ jsx("th", { children: "Sex" })
			] }) }), /* @__PURE__ */ jsx("tbody", { children: dependants.map((dependant) => /* @__PURE__ */ jsxs("tr", { children: [
				/* @__PURE__ */ jsxs("td", { children: [/* @__PURE__ */ jsxs("strong", { children: [
					dependant.first_name,
					" ",
					dependant.last_name
				] }), /* @__PURE__ */ jsx("small", { children: dependant.number || "Number pending" })] }),
				/* @__PURE__ */ jsx("td", { children: dependant.relationship_to_principal || "Not specified" }),
				/* @__PURE__ */ jsx("td", { children: dependant.gender ? sentenceCase(dependant.gender) : "—" })
			] }, dependant.id)) })] })
		}) : /* @__PURE__ */ jsx("p", { children: "No dependants linked to this member." })]
	});
}
//#endregion
//#region src/components/admin/GroupMemberAssignPanel.tsx
var today$1 = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
function GroupMemberAssignPanel({ member, createdBy, onClose, onAssigned }) {
	const [groups, setGroups] = useState([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [current, setCurrent] = useState(true);
	const [error, setError] = useState("");
	useEffect(() => {
		listGroups().then((items) => setGroups(items.filter((item) => item.is_current && item.status.toLowerCase() === "active"))).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}, []);
	async function submit(event) {
		event.preventDefault();
		setError("");
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const joinDate = value("join_date");
		const exitDate = value("exit_date");
		if (exitDate && exitDate < joinDate) {
			setError("Exit date cannot precede join date.");
			setSaving(false);
			return;
		}
		try {
			await assignGroupMember({
				group_number: value("group_number"),
				member_id: member.id,
				member_number: member.number || "",
				member_role: value("member_role") || null,
				membership_number: value("membership_number") || null,
				join_date: joinDate,
				exit_date: exitDate || null,
				is_current: current,
				created_by: createdBy
			});
			onAssigned();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not assign member to group.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "group-create-panel",
		children: [
			/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
				className: "eyebrow",
				children: "Group membership"
			}), /* @__PURE__ */ jsx("h2", { children: "Assign member to group" })] }), /* @__PURE__ */ jsx(Button, {
				kind: "ghost",
				hasIconOnly: true,
				iconDescription: "Close form",
				renderIcon: Close,
				onClick: onClose
			})] }),
			/* @__PURE__ */ jsxs("p", { children: [
				"Assign ",
				/* @__PURE__ */ jsxs("strong", { children: [
					member.first_name,
					" ",
					member.last_name
				] }),
				" to an active group."
			] }),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not assign group",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs("form", {
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsxs(Select, {
						id: "assignment-group",
						name: "group_number",
						labelText: "Group",
						disabled: loading,
						required: true,
						children: [/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: loading ? "Loading groups…" : groups.length ? "Select group" : "No active groups available"
						}), groups.map((item) => /* @__PURE__ */ jsx(SelectItem, {
							value: item.group_number,
							text: `${item.group_name} (${item.group_number})`
						}, item.id))]
					}),
					/* @__PURE__ */ jsxs(Select, {
						id: "assignment-member-role",
						name: "member_role",
						labelText: "Member role",
						defaultValue: "member",
						children: [
							/* @__PURE__ */ jsx(SelectItem, {
								value: "member",
								text: "Member"
							}),
							/* @__PURE__ */ jsx(SelectItem, {
								value: "leader",
								text: "Group leader"
							}),
							/* @__PURE__ */ jsx(SelectItem, {
								value: "secretary",
								text: "Secretary"
							}),
							/* @__PURE__ */ jsx(SelectItem, {
								value: "treasurer",
								text: "Treasurer"
							})
						]
					}),
					/* @__PURE__ */ jsx(TextInput, {
						id: "assignment-membership-number",
						name: "membership_number",
						labelText: "Group membership number"
					}),
					/* @__PURE__ */ jsx(TextInput, {
						id: "assignment-join-date",
						name: "join_date",
						type: "date",
						labelText: "Join date",
						defaultValue: today$1,
						required: true
					}),
					/* @__PURE__ */ jsx(TextInput, {
						id: "assignment-exit-date",
						name: "exit_date",
						type: "date",
						labelText: "Exit date"
					}),
					/* @__PURE__ */ jsx(Checkbox, {
						id: "assignment-current",
						labelText: "Current group membership",
						checked: current,
						onChange: (_, data) => setCurrent(data.checked)
					}),
					/* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: Group,
						disabled: saving || loading || groups.length === 0,
						children: saving ? "Assigning…" : "Assign to group"
					})
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/ResourceBrowser.tsx
var configs = {
	Members: {
		description: "View registered CBHI members and manage package enrollments.",
		icon: UserMultiple,
		action: "Add member",
		columns: [
			["number", "Member number"],
			["name", "Full name"],
			["gender", "Sex"],
			["phone", "Phone"],
			["group_name", "Group"],
			["scheme_name", "Scheme"],
			["organisation_name", "Organisation"]
		]
	},
	Groups: {
		description: "View community insurance groups and register new groups.",
		icon: Group,
		action: "Add group",
		columns: [
			["group_number", "Group number"],
			["group_name", "Group name"],
			["total_members", "Total members"],
			["registration_number", "Registration number"],
			["phone_number", "Phone"]
		]
	},
	Organisations: {
		description: "View facilities participating in the CBHI programme.",
		icon: Group,
		action: "Add facility",
		columns: [
			["code", "Code"],
			["name", "Facility"],
			["type_name", "Type"],
			["phone_number", "Phone"],
			["email", "Email"]
		]
	},
	Schemes: {
		description: "Manage insurance schemes under participating facilities.",
		icon: Plan,
		action: "Add scheme",
		columns: [
			["scheme_code", "Scheme code"],
			["name", "Scheme"],
			["scheme_type", "Type"],
			["organisation_name", "Facility"]
		]
	},
	Policies: {
		description: "Create and manage packages issued under insurance schemes.",
		icon: Security,
		action: "Add package",
		columns: [
			["policy_code", "Package code"],
			["name", "Package"],
			["scheme_name", "Scheme"],
			["premium_summary", "Premium (UGX)"],
			["dependants_summary", "Maximum dependants"],
			["effective_date", "Effective date"]
		]
	},
	Locations: {
		description: "Browse the administrative locations configured for enrolment and reporting.",
		icon: Location,
		action: "Location transaction",
		columns: [
			["code", "Code"],
			["country", "Country"],
			["sub_region", "Sub-region"],
			["district", "District"],
			["village", "Village"]
		]
	}
};
function formatCellValue(key, value) {
	const text = String(value ?? "").trim();
	if (!text) return "—";
	return key === "gender" ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : text;
}
function ResourceBrowser({ resource, onOpenOperations, onOpenMember, createdBy, createdByID, searchQuery }) {
	const [rows, setRows] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [selected, setSelected] = useState([]);
	const [notice, setNotice] = useState("");
	const [deleting, setDeleting] = useState(false);
	const [page, setPage] = useState(1);
	const [total, setTotal] = useState(0);
	const [schemePackages, setSchemePackages] = useState(null);
	const [packagesRevision, setPackagesRevision] = useState(0);
	const [creating, setCreating] = useState(false);
	const [editing, setEditing] = useState(false);
	const [enrolling, setEnrolling] = useState(false);
	const [editingEnrollment, setEditingEnrollment] = useState(false);
	const [enrolledMemberID, setEnrolledMemberID] = useState(null);
	const [addingDependant, setAddingDependant] = useState(false);
	const [assigningGroup, setAssigningGroup] = useState(false);
	const [statusFilter, setStatusFilter] = useState("all");
	const config = configs[resource];
	const Icon = config.icon;
	function load() {
		setLoading(true);
		setError("");
		let request;
		if (resource === "Members") request = listMembers().then((records) => records.map((record) => ({
			...record,
			name: `${record.first_name} ${record.last_name}`,
			phone: record.primary_phone_number
		})));
		else if (resource === "Groups") request = listGroups().then((records) => records.map((record) => ({ ...record })));
		else if (resource === "Organisations") request = listOrganisationPage(page, 25).then((result) => {
			setTotal(result.total);
			return result.items.map((record) => ({ ...record }));
		});
		else if (resource === "Schemes") request = listSchemePage(page, 25).then((result) => {
			setTotal(result.total);
			return result.items.map((record) => ({ ...record }));
		});
		else if (resource === "Policies") request = listPolicies().then((records) => records.map((record) => ({
			...record,
			premium_summary: record.premiums?.map((premium) => `${premium.premium_amount.toLocaleString("en-UG", {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			})} / ${premium.payment_frequency.toLowerCase().replaceAll("_", "-")}`).join("; ") || "Not configured",
			dependants_summary: record.premiums?.map((premium) => `${premium.max_dependants}${record.premiums.length > 1 ? ` (${premium.payment_frequency.toLowerCase().replaceAll("_", "-")})` : ""}`).join("; ") || "—"
		})));
		else request = listResourceLocations(page, 25).then((result) => {
			setTotal(result.total);
			return result.items.map((record) => ({ ...record }));
		});
		request.then(setRows).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}
	useEffect(() => {
		setPage(1);
		setSchemePackages(null);
	}, [resource]);
	useEffect(() => {
		setSelected([]);
		setEnrolling(false);
		setEditingEnrollment(false);
		setAssigningGroup(false);
		setStatusFilter("all");
		load();
	}, [resource, page]);
	const visible = useMemo(() => rows.filter((row) => JSON.stringify(row).toLowerCase().includes(searchQuery.toLowerCase()) && (statusFilter === "all" || (resource === "Organisations" ? String(row.type_name ?? "").toLowerCase() === statusFilter : String(row.status ?? "").toLowerCase() === statusFilter))), [
		rows,
		searchQuery,
		statusFilter,
		resource
	]);
	const organisationTypes = useMemo(() => [...new Set(rows.map((row) => String(row.type_name ?? "")).filter(Boolean))].sort(), [rows]);
	const displayResource = resource === "Policies" ? "Packages" : resource === "Organisations" ? "Facilities" : resource;
	const singular = resource === "Organisations" ? "facility" : resource === "Policies" ? "package" : resource.toLowerCase().replace(/s$/, "");
	const selectedRows = rows.filter((row) => selected.includes(row.id));
	const selectedRow = selectedRows.length === 1 ? selectedRows[0] : null;
	const selectedMemberID = resource === "Members" ? selectedRow?.id : void 0;
	const hasEnrollment = selectedMemberID !== void 0 && enrolledMemberID === selectedMemberID;
	useEffect(() => {
		let cancelled = false;
		setEnrolledMemberID(null);
		if (selectedMemberID !== void 0) listMemberPolicyEnrollments(selectedMemberID).then((enrollments) => {
			if (!cancelled && enrollments.length > 0) setEnrolledMemberID(selectedMemberID);
		}).catch((cause) => {
			if (!cancelled) setError(cause.message);
		});
		return () => {
			cancelled = true;
		};
	}, [selectedMemberID, rows]);
	const allVisibleSelected = visible.length > 0 && visible.every((row) => selected.includes(row.id));
	const usesPersistentActions = [
		"Members",
		"Groups",
		"Organisations",
		"Schemes"
	].includes(resource);
	function toggle(id, checked) {
		setEditing(false);
		setEnrolling(false);
		setEditingEnrollment(false);
		setSelected((current) => checked ? [.../* @__PURE__ */ new Set([...current, id])] : current.filter((item) => item !== id));
	}
	function toggleAll(checked) {
		const visibleIds = visible.map((row) => row.id);
		setSelected((current) => checked ? [.../* @__PURE__ */ new Set([...current, ...visibleIds])] : current.filter((id) => !visibleIds.includes(id)));
	}
	function perform(message, openOperations = false) {
		setNotice(message);
		if (openOperations) onOpenOperations();
	}
	async function deleteRows(records = selectedRows) {
		if (deleting || !records.length || !window.confirm(`Delete ${records.length} selected ${singular}${records.length === 1 ? "" : "s"}? Records will be retained in the database.`)) return;
		setDeleting(true);
		setError("");
		setNotice("");
		try {
			const result = await deleteRecords(resource.toLowerCase(), records.map((row) => row.id));
			setSelected([]);
			setEditing(false);
			setSchemePackages(null);
			if (result.deleted) setNotice(`${result.deleted} record${result.deleted === 1 ? "" : "s"} deleted.`);
			load();
			if (result.errors.length) setError(`${result.errors.length} deletion(s) failed: ${result.errors[0]}`);
		} finally {
			setDeleting(false);
		}
	}
	return /* @__PURE__ */ jsxs(ListPage, { children: [
		/* @__PURE__ */ jsxs(PageHeading, { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h1", { children: displayResource }), /* @__PURE__ */ jsx("p", { children: config.description })] }), /* @__PURE__ */ jsxs("div", {
			className: "users-heading-actions",
			children: [[
				"Groups",
				"Members",
				"Organisations",
				"Schemes",
				"Policies"
			].includes(resource) ? /* @__PURE__ */ jsxs("div", {
				className: "filter-control",
				children: [/* @__PURE__ */ jsx(Filter, { size: 16 }), /* @__PURE__ */ jsxs(Select, {
					id: `${resource}-filter`,
					labelText: `${displayResource} filter`,
					hideLabel: true,
					value: statusFilter,
					onChange: (event) => setStatusFilter(event.target.value),
					size: "md",
					children: [/* @__PURE__ */ jsx(SelectItem, {
						value: "all",
						text: "Filter"
					}), resource === "Organisations" ? organisationTypes.map((type) => /* @__PURE__ */ jsx(SelectItem, {
						value: type.toLowerCase(),
						text: type
					}, type)) : /* @__PURE__ */ jsxs(Fragment, { children: [
						/* @__PURE__ */ jsx(SelectItem, {
							value: "active",
							text: "Active"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "pending",
							text: "Pending"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "inactive",
							text: "Inactive"
						})
					] })]
				})]
			}) : /* @__PURE__ */ jsx(Button, {
				className: "diagram-filter-button",
				kind: "secondary",
				size: "md",
				renderIcon: Filter,
				onClick: () => setNotice(`Use the search box to filter ${resource.toLowerCase()}.`),
				children: "Filter"
			}), /* @__PURE__ */ jsxs(Button, {
				className: "diagram-primary-action",
				kind: "primary",
				size: "md",
				renderIcon: Add,
				onClick: [
					"Groups",
					"Members",
					"Organisations",
					"Schemes",
					"Policies"
				].includes(resource) ? () => {
					setCreating(true);
					setEditing(false);
					setEnrolling(false);
					setSelected([]);
				} : onOpenOperations,
				children: [
					config.action,
					" ",
					/* @__PURE__ */ jsx("span", {
						"aria-hidden": "true",
						children: "⌄"
					})
				]
			})]
		})] }),
		error && /* @__PURE__ */ jsx(InlineNotification, {
			kind: "error",
			lowContrast: true,
			title: `Could not load ${displayResource.toLowerCase()}`,
			subtitle: error,
			onClose: () => setError("")
		}),
		notice && /* @__PURE__ */ jsx(InlineNotification, {
			kind: "success",
			lowContrast: true,
			title: notice,
			onClose: () => setNotice("")
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "entity",
			open: resource === "Schemes" && !!schemePackages,
			onClose: () => setSchemePackages(null),
			size: "lg",
			children: resource === "Schemes" && schemePackages && /* @__PURE__ */ jsx(PolicyCreatePanel, {
				scheme: schemePackages,
				createdBy,
				onClose: () => setSchemePackages(null),
				onCreated: () => {
					setSchemePackages(null);
					setPackagesRevision((value) => value + 1);
					setNotice("Package created successfully.");
				}
			}, schemePackages.id)
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			open: resource === "Members" && creating,
			onClose: () => setCreating(false),
			size: "lg",
			children: /* @__PURE__ */ jsx(MemberCreatePanel, {
				createdBy,
				onClose: () => setCreating(false),
				onCreated: () => {
					setCreating(false);
					setNotice("Member registered successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "group",
			open: resource === "Groups" && creating,
			onClose: () => setCreating(false),
			size: "md",
			children: /* @__PURE__ */ jsx(GroupCreatePanel, {
				createdBy,
				onClose: () => setCreating(false),
				onCreated: () => {
					setCreating(false);
					setNotice("Group registered successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "entity",
			open: resource === "Schemes" && creating,
			onClose: () => setCreating(false),
			size: "md",
			children: resource === "Schemes" && creating && /* @__PURE__ */ jsx(SchemeCreatePanel, {
				createdBy: createdByID,
				onClose: () => setCreating(false),
				onCreated: () => {
					setCreating(false);
					setNotice("Scheme registered successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "entity",
			open: resource === "Policies" && creating,
			onClose: () => setCreating(false),
			size: "md",
			children: resource === "Policies" && creating && /* @__PURE__ */ jsx(PolicyCreatePanel, {
				createdBy,
				onClose: () => setCreating(false),
				onCreated: () => {
					setCreating(false);
					setNotice("Package created successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "organisation",
			open: resource === "Organisations" && creating,
			onClose: () => setCreating(false),
			size: "md",
			children: /* @__PURE__ */ jsx(OrganisationCreatePanel, {
				createdBy,
				onClose: () => setCreating(false),
				onCreated: () => {
					setCreating(false);
					setNotice("Facility registered successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "entity",
			open: resource === "Schemes" && editing && Boolean(selectedRow),
			onClose: () => setEditing(false),
			size: "md",
			children: resource === "Schemes" && editing && selectedRow && /* @__PURE__ */ jsx(SchemeCreatePanel, {
				initial: selectedRow,
				createdBy: createdByID,
				onClose: () => setEditing(false),
				onCreated: () => {
					setEditing(false);
					setNotice("Scheme updated successfully.");
					load();
				}
			}, selectedRow.id)
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "entity",
			open: resource === "Policies" && editing && Boolean(selectedRow),
			onClose: () => setEditing(false),
			children: resource === "Policies" && editing && selectedRow && /* @__PURE__ */ jsx(PolicyEditPanel, {
				id: selectedRow.id,
				updatedBy: createdBy,
				onClose: () => setEditing(false),
				onUpdated: () => {
					setEditing(false);
					setNotice("Package updated successfully.");
					load();
				}
			}, selectedRow.id)
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "group",
			open: resource === "Groups" && editing && Boolean(selectedRow),
			onClose: () => setEditing(false),
			size: "md",
			children: selectedRow && /* @__PURE__ */ jsx(GroupEditPanel, {
				group: selectedRow,
				updatedBy: createdBy,
				onClose: () => setEditing(false),
				onUpdated: () => {
					setEditing(false);
					setNotice("Group updated successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "memberEdit",
			open: resource === "Members" && editing && Boolean(selectedRow),
			onClose: () => setEditing(false),
			size: "lg",
			children: selectedRow && /* @__PURE__ */ jsx(MemberEditPanel, {
				member: selectedRow,
				updatedBy: createdBy,
				onClose: () => setEditing(false),
				onAddDependant: () => {
					setEditing(false);
					setAddingDependant(true);
				},
				onEditEnrollment: hasEnrollment ? () => {
					setEditing(false);
					setEditingEnrollment(true);
				} : void 0,
				onUpdated: () => {
					setEditing(false);
					setNotice("Member updated successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "edit",
			open: resource === "Members" && enrolling && Boolean(selectedRow),
			onClose: () => setEnrolling(false),
			size: "md",
			"aria-label": "Enroll member in package",
			children: resource === "Members" && enrolling && selectedRow && /* @__PURE__ */ jsx(PolicyMemberEnrollPanel, {
				member: selectedRow,
				createdBy,
				onClose: () => setEnrolling(false),
				onEnrolled: () => {
					setEnrolling(false);
					setNotice("Member enrolled in package successfully.");
					load();
				}
			}, selectedRow.id)
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "edit",
			open: resource === "Members" && editingEnrollment && hasEnrollment,
			onClose: () => setEditingEnrollment(false),
			size: "md",
			children: selectedRow && /* @__PURE__ */ jsx(PolicyMemberEditPanel, {
				member: selectedRow,
				updatedBy: createdBy,
				onClose: () => setEditingEnrollment(false),
				onUpdated: () => {
					setEditingEnrollment(false);
					setNotice("Member enrollment updated successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			open: resource === "Members" && addingDependant && Boolean(selectedRow),
			onClose: () => setAddingDependant(false),
			size: "lg",
			children: selectedRow && /* @__PURE__ */ jsx(MemberCreatePanel, {
				dependentOf: selectedRow,
				createdBy,
				onClose: () => setAddingDependant(false),
				onCreated: () => {
					setAddingDependant(false);
					setNotice("Dependant registered and linked successfully.");
					load();
				}
			})
		}),
		/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "edit",
			open: resource === "Members" && assigningGroup && Boolean(selectedRow),
			onClose: () => setAssigningGroup(false),
			size: "md",
			children: selectedRow && /* @__PURE__ */ jsx(GroupMemberAssignPanel, {
				member: selectedRow,
				createdBy,
				onClose: () => setAssigningGroup(false),
				onAssigned: () => {
					setAssigningGroup(false);
					setNotice("Member assigned to group successfully.");
					load();
				}
			})
		}),
		(usesPersistentActions || selected.length > 0) && /* @__PURE__ */ jsxs("div", {
			className: `selection-toolbar resource-selection-toolbar${usesPersistentActions ? " resource-actions-bar" : ""}`,
			children: [/* @__PURE__ */ jsx(Checkbox, {
				id: `${resource}-toolbar-select-all`,
				labelText: allVisibleSelected ? "Unselect all" : "Select all",
				checked: allVisibleSelected,
				onChange: (_, data) => toggleAll(data.checked)
			}), selected.length > 0 && /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsxs("strong", { children: [
					selected.length,
					" ",
					singular,
					selected.length > 1 ? "s" : "",
					" selected"
				] }),
				selected.length === 1 && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: Edit,
					onClick: () => [
						"Groups",
						"Members",
						"Policies",
						"Schemes"
					].includes(resource) ? setEditing(true) : perform(`Editing ${String(selectedRow?.name ?? selectedRow?.group_name)}.`),
					children: "Edit"
				}),
				resource === "Schemes" && selectedRow && /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: Add,
					onClick: () => setSchemePackages({
						id: selectedRow.id,
						name: String(selectedRow.name)
					}),
					children: "Add package"
				}) }),
				resource === "Members" && selected.length === 1 && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: UserFollow,
					onClick: () => {
						setEnrolling(true);
						setEditing(false);
						setEditingEnrollment(false);
					},
					children: "Enroll in package"
				}),
				resource === "Members" && selected.length === 1 && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: UserFollow,
					onClick: () => {
						setAddingDependant(true);
						setEditing(false);
						setEnrolling(false);
						setEditingEnrollment(false);
					},
					children: "Add dependant"
				}),
				resource === "Members" && hasEnrollment && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: Edit,
					onClick: () => {
						setEditingEnrollment(true);
						setEnrolling(false);
						setEditing(false);
					},
					children: "Edit enrollment"
				}),
				resource === "Members" && selected.length === 1 && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: Group,
					onClick: () => {
						setAssigningGroup(true);
						setEditing(false);
						setEnrolling(false);
						setEditingEnrollment(false);
						setAddingDependant(false);
					},
					children: "Assign to group"
				}),
				/* @__PURE__ */ jsx(Button, {
					kind: "danger--ghost",
					size: "sm",
					renderIcon: TrashCan,
					disabled: deleting,
					onClick: () => void deleteRows(),
					children: deleting ? "Deleting…" : "Delete"
				}),
				resource === "Groups" && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: UserMultiple,
					onClick: () => perform("Opening member assignment transaction.", true),
					children: "Add members"
				}),
				resource === "Organisations" && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: UserMultiple,
					onClick: () => perform("Facility users selected."),
					children: "Manage users"
				}),
				resource === "Locations" && /* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					renderIcon: Group,
					onClick: () => perform("Related organisations selected."),
					children: "View organisations"
				}),
				/* @__PURE__ */ jsx("button", {
					className: "toolbar-close",
					"aria-label": "Clear selection",
					onClick: () => setSelected([]),
					children: "×"
				})
			] })]
		}),
		/* @__PURE__ */ jsxs("div", {
			className: "resource-master-detail",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "resource-table-wrap",
				children: [
					/* @__PURE__ */ jsxs("table", {
						className: "resource-table",
						children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
							usesPersistentActions ? /* @__PURE__ */ jsx("th", { "aria-label": "Row selection" }) : /* @__PURE__ */ jsx("th", { children: /* @__PURE__ */ jsx(Checkbox, {
								id: `${resource}-all`,
								labelText: "Select all",
								hideLabel: true,
								checked: allVisibleSelected,
								onChange: (_, data) => toggleAll(data.checked)
							}) }),
							config.columns.map(([, label]) => /* @__PURE__ */ jsx("th", { children: label }, label)),
							/* @__PURE__ */ jsx("th", { children: "Actions" })
						] }) }), /* @__PURE__ */ jsx("tbody", { children: visible.map((row) => /* @__PURE__ */ jsxs("tr", {
							className: `${selected.includes(row.id) ? "selected " : ""}${resource === "Members" ? "member-link-row" : ""}`,
							onClick: () => resource === "Members" && row.number && onOpenMember ? onOpenMember(String(row.number)) : toggle(row.id, !selected.includes(row.id)),
							children: [
								/* @__PURE__ */ jsx("td", {
									onClick: (event) => event.stopPropagation(),
									children: /* @__PURE__ */ jsx(Checkbox, {
										id: `${resource}-${row.id}`,
										labelText: `Select record ${row.id}`,
										hideLabel: true,
										checked: selected.includes(row.id),
										onChange: (_, data) => toggle(row.id, data.checked)
									})
								}),
								config.columns.map(([key]) => /* @__PURE__ */ jsx("td", { children: formatCellValue(key, row[key]) }, key)),
								/* @__PURE__ */ jsx("td", {
									onClick: (event) => event.stopPropagation(),
									children: resource === "Schemes" ? /* @__PURE__ */ jsxs(OverflowMenu, {
										ariaLabel: `Actions for ${String(row.name)}`,
										iconDescription: `Actions for ${String(row.name)}`,
										size: "sm",
										flipped: true,
										children: [
											/* @__PURE__ */ jsx(OverflowMenuItem, {
												itemText: "Edit",
												onClick: () => {
													setSelected([row.id]);
													setSchemePackages(null);
													setEditing(true);
												}
											}),
											/* @__PURE__ */ jsx(OverflowMenuItem, {
												isDelete: true,
												itemText: "Delete",
												disabled: deleting,
												onClick: () => void deleteRows([row])
											}),
											/* @__PURE__ */ jsx(OverflowMenuItem, {
												itemText: "Add package",
												onClick: () => {
													setSelected([row.id]);
													setEditing(false);
													setSchemePackages({
														id: row.id,
														name: String(row.name)
													});
												}
											})
										]
									}) : /* @__PURE__ */ jsx("button", {
										className: "row-menu",
										"aria-label": "Record actions",
										onClick: () => setSelected([row.id]),
										children: /* @__PURE__ */ jsx(OverflowMenuVertical, { size: 18 })
									})
								})
							]
						}, row.id)) })]
					}),
					loading && /* @__PURE__ */ jsxs("div", {
						className: "resource-empty",
						children: [/* @__PURE__ */ jsx(Icon, { size: 28 }), /* @__PURE__ */ jsxs("p", { children: [
							"Loading ",
							displayResource.toLowerCase(),
							" from the database…"
						] })]
					}),
					!loading && !error && visible.length === 0 && /* @__PURE__ */ jsxs("div", {
						className: "resource-empty",
						children: [/* @__PURE__ */ jsx(Icon, { size: 28 }), /* @__PURE__ */ jsxs("p", { children: [
							"No ",
							displayResource.toLowerCase(),
							" found."
						] })]
					})
				]
			}), /* @__PURE__ */ jsx("aside", {
				className: `resource-context${editing && ![
					"Members",
					"Groups",
					"Policies",
					"Schemes"
				].includes(resource) ? " creating" : ""}`,
				children: selectedRow ? /* @__PURE__ */ jsxs(Fragment, { children: [
					/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("h2", { children: String(selectedRow.name ?? selectedRow.group_name ?? selectedRow.policy_code ?? selectedRow.code) }), /* @__PURE__ */ jsx("button", {
						"aria-label": "Close details",
						onClick: () => setSelected([]),
						children: "×"
					})] }),
					/* @__PURE__ */ jsx("div", {
						className: "resource-context-icon",
						children: /* @__PURE__ */ jsx(Icon, { size: 28 })
					}),
					/* @__PURE__ */ jsx("dl", { children: config.columns.map(([key, label]) => /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: label }), /* @__PURE__ */ jsx("dd", { children: String(selectedRow[key] ?? "—") })] }, key)) }),
					resource === "Groups" && /* @__PURE__ */ jsx("dl", { children: [["male_members", "Male members"], ["female_members", "Female members"]].map(([key, label]) => /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: label }), /* @__PURE__ */ jsx("dd", { children: String(selectedRow[key] ?? "—") })] }, key)) }),
					resource === "Schemes" && /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsx(SchemePackagesPanel, {
						schemeID: selectedRow.id,
						refreshKey: packagesRevision
					}, selectedRow.id) }),
					resource === "Members" && /* @__PURE__ */ jsx(MemberDependantsPanel, { memberID: selectedRow.id }),
					resource !== "Members" && resource !== "Schemes" && /* @__PURE__ */ jsxs(Button, {
						kind: "tertiary",
						size: "sm",
						renderIcon: Edit,
						onClick: () => [
							"Groups",
							"Policies",
							"Schemes"
						].includes(resource) ? setEditing(true) : perform(`Editing ${String(selectedRow.name ?? selectedRow.group_name ?? selectedRow.policy_code ?? selectedRow.code)}.`),
						children: ["Edit ", singular]
					})
				] }) : /* @__PURE__ */ jsxs("div", {
					className: "context-empty",
					children: [
						/* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx(Icon, { size: 34 }) }),
						/* @__PURE__ */ jsx("h2", { children: selected.length > 1 ? `${selected.length} ${displayResource.toLowerCase()} selected` : `No ${singular} selected` }),
						/* @__PURE__ */ jsx("p", { children: selected.length > 1 ? "Choose an action from the toolbar." : `Select a ${singular} to view details and available actions.` })
					]
				})
			})]
		}),
		/* @__PURE__ */ jsx(ListPageFooter, { children: [
			"Locations",
			"Organisations",
			"Schemes"
		].includes(resource) ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("span", { children: [
			"Showing ",
			(page - 1) * 25 + (visible.length ? 1 : 0),
			"–",
			Math.min((page - 1) * 25 + visible.length, total),
			" of ",
			total,
			" ",
			displayResource.toLowerCase()
		] }), /* @__PURE__ */ jsxs("div", {
			className: "resource-pagination",
			children: [
				/* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					disabled: page === 1,
					onClick: () => setPage((current) => current - 1),
					children: "Previous"
				}),
				/* @__PURE__ */ jsxs("b", { children: [
					"Page ",
					page,
					" of ",
					Math.max(1, Math.ceil(total / 25))
				] }),
				/* @__PURE__ */ jsx(Button, {
					kind: "ghost",
					size: "sm",
					disabled: page * 25 >= total,
					onClick: () => setPage((current) => current + 1),
					children: "Next"
				})
			]
		})] }) : /* @__PURE__ */ jsxs(Fragment, { children: [
			"Showing ",
			visible.length,
			" record",
			visible.length === 1 ? "" : "s"
		] }) })
	] });
}
//#endregion
//#region src/components/admin/UserCreatePanel.tsx
function UserCreatePanel({ createdBy, onClose, onCreated }) {
	const [activeSection, setActiveSection] = useState("user-account");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");
	const [units, setUnits] = useState([]);
	const [roles, setRoles] = useState([]);
	const [loadingRoles, setLoadingRoles] = useState(true);
	const [loadingUnits, setLoadingUnits] = useState(true);
	const [unitsError, setUnitsError] = useState("");
	const [selectedUnit, setSelectedUnit] = useState(null);
	const [selectedRoles, setSelectedRoles] = useState([]);
	const steps = [
		[
			"user-account",
			"Account information",
			"Sign-in and access details"
		],
		[
			"user-personal",
			"Personal information",
			"Name and gender"
		],
		[
			"user-contact",
			"Contact information",
			"Email and phone details"
		]
	];
	function loadUnits() {
		setLoadingUnits(true);
		setUnitsError("");
		listAccessibleOrganisationUnits().then(setUnits).catch((cause) => setUnitsError(cause.message)).finally(() => setLoadingUnits(false));
	}
	useEffect(() => {
		listRoles().then(setRoles).catch((cause) => setError(cause.message)).finally(() => setLoadingRoles(false));
		loadUnits();
	}, []);
	async function submit(event) {
		event.preventDefault();
		setError("");
		if (selectedUnit == null) {
			setError("Select an organisation.");
			return;
		}
		setSubmitting(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const optional = (key) => value(key) || null;
		try {
			const created = await createUser({
				username: value("username"),
				password: value("password"),
				first_name: optional("first_name"),
				middle_name: optional("middle_name"),
				last_name: optional("last_name"),
				email: value("email"),
				phone_number: optional("phone_number"),
				gender: optional("gender"),
				status: "active",
				is_active: true,
				created_by: createdBy,
				organisation_unit_id: selectedUnit,
				role_name: selectedRoles[0],
				is_primary: true
			});
			if (selectedRoles.length > 1) await replaceUserRoles(created.uuid, selectedRoles, createdBy);
			onCreated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "User creation failed.");
		} finally {
			setSubmitting(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel user-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " User management " }),
				title: /* @__PURE__ */ jsx(Fragment, { children: " Create system user " }),
				description: /* @__PURE__ */ jsx(Fragment, { children: " Capture account, personal, contact, and access information in one transaction. " }),
				onClose
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not create user",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " user-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsxs("aside", {
						className: "member-step-rail",
						"aria-label": "User creation sections",
						children: [/* @__PURE__ */ jsx("ol", { children: steps.map(([id, title, description], index) => /* @__PURE__ */ jsx("li", {
							className: activeSection === id ? "active" : "",
							children: /* @__PURE__ */ jsxs("a", {
								href: `#${id}`,
								onClick: () => setActiveSection(id),
								children: [/* @__PURE__ */ jsx("span", { children: index + 1 }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: title }), /* @__PURE__ */ jsx("small", { children: description })] })]
							})
						}, id)) }), /* @__PURE__ */ jsxs("div", {
							className: "member-help",
							children: [/* @__PURE__ */ jsx("b", { children: "Need help?" }), /* @__PURE__ */ jsx("p", { children: "Contact your system administrator for help assigning the correct role." })]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							/* @__PURE__ */ jsx(FormSection, {
								id: "user-account",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Account information " }),
								icon: /* @__PURE__ */ jsx(Security, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "create-user-username",
											name: "username",
											labelText: "Username",
											autoComplete: "username",
											required: true
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "create-user-password",
											name: "password",
											type: "password",
											labelText: "Temporary password",
											autoComplete: "new-password",
											required: true
										}),
										/* @__PURE__ */ jsx(OrganisationHierarchyPicker, {
											units,
											selectedID: selectedUnit,
											onSelect: setSelectedUnit,
											loading: loadingUnits,
											error: unitsError,
											onRetry: loadUnits
										}),
										/* @__PURE__ */ jsx(MultiSelect, {
											className: "user-role-dropdown",
											id: "create-user-roles",
											titleText: "Roles",
											label: loadingRoles ? "Loading roles…" : "Select roles",
											items: roles,
											itemToString: (role) => role?.role_name ?? "",
											selectedItems: roles.filter((role) => selectedRoles.includes(role.role_name)),
											onChange: ({ selectedItems }) => setSelectedRoles((selectedItems ?? []).map((role) => role.role_name)),
											disabled: loadingRoles,
											size: "sm"
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "user-personal",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Personal information " }),
								icon: /* @__PURE__ */ jsx(User, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "create-user-first-name",
											name: "first_name",
											labelText: "First name"
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "create-user-middle-name",
											name: "middle_name",
											labelText: "Middle name"
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "create-user-last-name",
											name: "last_name",
											labelText: "Last name"
										}),
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "create-user-gender",
											name: "gender",
											labelText: "Sex",
											children: [
												/* @__PURE__ */ jsx(SelectItem, {
													value: "",
													text: "Select sex"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "male",
													text: "Male"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "female",
													text: "Female"
												})
											]
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "user-contact",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Contact information " }),
								icon: /* @__PURE__ */ jsx(Email, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "create-user-email",
										name: "email",
										type: "email",
										labelText: "Email address",
										required: true
									}), /* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "create-user-phone",
										name: "phone_number",
										type: "tel",
										labelText: "Phone number",
										placeholder: "+256 700 000 000"
									})]
								})
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "secondary",
						onClick: onClose,
						children: "Cancel"
					}), /* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: ArrowRight,
						disabled: submitting || loadingRoles || loadingUnits || !!unitsError || selectedUnit == null || selectedRoles.length === 0,
						children: submitting ? "Creating…" : "Create user"
					})] })
				]
			})
		]
	});
}
//#endregion
//#region src/components/admin/UserEditPanel.tsx
function UserEditPanel({ user, updatedBy, onClose, onUpdated }) {
	const [activeSection, setActiveSection] = useState("edit-user-account");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [roles, setRoles] = useState([]);
	const [loadingRoles, setLoadingRoles] = useState(true);
	const [selectedRoles, setSelectedRoles] = useState(user.roles);
	const [units, setUnits] = useState([]);
	const [selectedUnit, setSelectedUnit] = useState(user.organisationUnitID || null);
	const [unitsError, setUnitsError] = useState("");
	const [loadingUnits, setLoadingUnits] = useState(true);
	function loadUnits() {
		setLoadingUnits(true);
		setUnitsError("");
		listAccessibleOrganisationUnits().then(setUnits).catch((cause) => setUnitsError(cause.message)).finally(() => setLoadingUnits(false));
	}
	useEffect(() => {
		loadUnits();
	}, []);
	const steps = [
		[
			"edit-user-account",
			"Account information",
			"Username and access"
		],
		[
			"edit-user-personal",
			"Personal information",
			"Name and gender"
		],
		[
			"edit-user-contact",
			"Contact information",
			"Email and phone details"
		],
		[
			"edit-user-status",
			"Status and review",
			"Verify and save changes"
		]
	];
	useEffect(() => {
		listRoles().then(setRoles).catch((cause) => setError(cause.message)).finally(() => setLoadingRoles(false));
	}, []);
	async function submit(event) {
		event.preventDefault();
		if (saving) return;
		setError("");
		if (!selectedUnit || !units.some((unit) => unit.id === selectedUnit)) {
			setError("Select an available organisation.");
			return;
		}
		setSaving(true);
		const data = new FormData(event.currentTarget);
		const value = (key) => String(data.get(key) ?? "").trim();
		const optional = (key) => value(key) || null;
		try {
			const status = value("status");
			await updateUser(user.uuid, {
				username: value("username"),
				first_name: optional("first_name"),
				middle_name: optional("middle_name"),
				last_name: optional("last_name"),
				email: value("email"),
				phone_number: optional("phone_number"),
				gender: optional("gender"),
				status,
				is_active: status === "active",
				updated_by: updatedBy,
				organisation_unit_id: selectedUnit
			});
			await replaceUserRoles(user.uuid, selectedRoles, updatedBy);
			onUpdated();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "User update failed.");
		} finally {
			setSaving(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "member-create-panel user-registration-panel",
		children: [
			/* @__PURE__ */ jsx(RegistrationHeader, {
				eyebrow: /* @__PURE__ */ jsx(Fragment, { children: " User management " }),
				title: /* @__PURE__ */ jsx(Fragment, { children: " Edit system user " }),
				description: /* @__PURE__ */ jsxs(Fragment, { children: [
					" Update all captured account and profile details for ",
					user.username,
					". "
				] }),
				onClose
			}),
			error && /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				lowContrast: true,
				title: "Could not update user",
				subtitle: error,
				onClose: () => setError("")
			}),
			/* @__PURE__ */ jsxs(RegistrationForm, {
				className: " user-registration-form",
				onSubmit: submit,
				children: [
					/* @__PURE__ */ jsx("aside", {
						className: "member-step-rail",
						"aria-label": "User edit sections",
						children: /* @__PURE__ */ jsx("ol", { children: steps.map(([id, title, description], index) => /* @__PURE__ */ jsx("li", {
							className: activeSection === id ? "active" : "",
							children: /* @__PURE__ */ jsxs("a", {
								href: `#${id}`,
								onClick: () => setActiveSection(id),
								children: [/* @__PURE__ */ jsx("span", { children: index + 1 }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: title }), /* @__PURE__ */ jsx("small", { children: description })] })]
							})
						}, id)) })
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "member-form-sections",
						children: [
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-user-account",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Account information " }),
								icon: /* @__PURE__ */ jsx(Security, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-user-username",
											name: "username",
											labelText: "Username",
											defaultValue: user.username,
											required: true
										}),
										/* @__PURE__ */ jsx(OrganisationHierarchyPicker, {
											units,
											selectedID: selectedUnit,
											onSelect: setSelectedUnit,
											loading: loadingUnits,
											error: unitsError,
											onRetry: loadUnits
										}),
										/* @__PURE__ */ jsx(MultiSelect, {
											className: "user-role-dropdown",
											id: "edit-user-roles",
											titleText: "Roles",
											label: loadingRoles ? "Loading roles…" : "Select roles",
											items: roles,
											itemToString: (role) => role?.role_name ?? "",
											selectedItems: roles.filter((role) => selectedRoles.includes(role.role_name)),
											onChange: ({ selectedItems }) => setSelectedRoles((selectedItems ?? []).map((role) => role.role_name)),
											disabled: loadingRoles,
											size: "sm"
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-user-personal",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Personal information " }),
								icon: /* @__PURE__ */ jsx(User, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-user-first-name",
											name: "first_name",
											labelText: "First name",
											defaultValue: user.firstName
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-user-middle-name",
											name: "middle_name",
											labelText: "Middle name",
											defaultValue: user.middleName
										}),
										/* @__PURE__ */ jsx(TextInput, {
											size: "sm",
											id: "edit-user-last-name",
											name: "last_name",
											labelText: "Last name",
											defaultValue: user.lastName
										}),
										/* @__PURE__ */ jsxs(Select, {
											size: "sm",
											id: "edit-user-gender",
											name: "gender",
											labelText: "Sex",
											defaultValue: user.gender,
											children: [
												/* @__PURE__ */ jsx(SelectItem, {
													value: "",
													text: "Select sex"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "male",
													text: "Male"
												}),
												/* @__PURE__ */ jsx(SelectItem, {
													value: "female",
													text: "Female"
												})
											]
										})
									]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-user-contact",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Contact information " }),
								icon: /* @__PURE__ */ jsx(Email, { size: 19 }),
								children: /* @__PURE__ */ jsxs("div", {
									className: "member-section-grid",
									children: [/* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "edit-user-email",
										name: "email",
										type: "email",
										labelText: "Email address",
										defaultValue: user.email,
										required: true
									}), /* @__PURE__ */ jsx(TextInput, {
										size: "sm",
										id: "edit-user-phone",
										name: "phone_number",
										type: "tel",
										labelText: "Phone number",
										defaultValue: user.phoneNumber
									})]
								})
							}),
							/* @__PURE__ */ jsx(FormSection, {
								id: "edit-user-status",
								title: /* @__PURE__ */ jsx(Fragment, { children: " Account status " }),
								icon: /* @__PURE__ */ jsx(Identification, { size: 19 }),
								children: /* @__PURE__ */ jsx("div", {
									className: "member-section-grid",
									children: /* @__PURE__ */ jsxs(Select, {
										size: "sm",
										id: "edit-user-status-value",
										name: "status",
										labelText: "Status",
										defaultValue: user.rawStatus || (user.isActive ? "active" : "inactive"),
										children: [
											/* @__PURE__ */ jsx(SelectItem, {
												value: "active",
												text: "Active"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "pending",
												text: "Pending"
											}),
											/* @__PURE__ */ jsx(SelectItem, {
												value: "inactive",
												text: "Inactive"
											})
										]
									})
								})
							})
						]
					}),
					/* @__PURE__ */ jsxs(FormActions, { children: [/* @__PURE__ */ jsx(Button, {
						type: "button",
						kind: "secondary",
						onClick: onClose,
						children: "Cancel"
					}), /* @__PURE__ */ jsx(Button, {
						type: "submit",
						renderIcon: ArrowRight,
						disabled: saving || loadingRoles || loadingUnits || !!unitsError || !selectedUnit || selectedRoles.length === 0,
						children: saving ? "Saving…" : "Save changes"
					})] })
				]
			})
		]
	});
}
//#endregion
//#region src/api/reports/dashboard.ts
function getDashboard(start, end, signal) {
	return getJSON(`/api/v1/dashboard?${new URLSearchParams({
		start,
		end
	})}`, { signal });
}
function getMembershipReport(signal) {
	return getJSON("/api/v1/dashboard/membership", { signal });
}
//#endregion
//#region src/components/reports/dashboardData.ts
function belongsTo(id, ancestor, units) {
	return hierarchyMatcher(units)(id, ancestor);
}
function hierarchyMatcher(units) {
	const byID = new Map(units.map((unit) => [unit.id, unit]));
	return (id, ancestor) => {
		const seen = /* @__PURE__ */ new Set();
		let current = id;
		while (current !== null && !seen.has(current)) {
			if (current === ancestor) return true;
			seen.add(current);
			current = byID.get(current)?.parent_id ?? null;
		}
		return false;
	};
}
function summarize(metrics) {
	return metrics.reduce((sum, row) => ({
		registered: sum.registered + row.registered,
		enrolled: sum.enrolled + row.enrolled,
		active: sum.active + row.active,
		users: sum.users + row.service_users,
		premiums: sum.premiums + row.premiums,
		costs: sum.costs + row.service_costs,
		cohort: sum.cohort + row.cohort,
		retained: sum.retained + row.retained
	}), {
		registered: 0,
		enrolled: 0,
		active: 0,
		users: 0,
		premiums: 0,
		costs: 0,
		cohort: 0,
		retained: 0
	});
}
function percent(numerator, denominator) {
	return denominator > 0 ? `${(numerator / denominator * 100).toLocaleString("en-UG", { maximumFractionDigits: 1 })}%` : "—";
}
function summarizeDemographics(metrics, dimension) {
	const counts = /* @__PURE__ */ new Map();
	for (const row of metrics) for (const bucket of row.demographics ?? []) if (bucket.dimension === dimension) counts.set(bucket.label, (counts.get(bucket.label) ?? 0) + bucket.count);
	const ageOrder = [
		"0–4",
		"5–9",
		"10–14",
		"15–19",
		"20–24",
		"25–29",
		"30–34",
		"35–39",
		"40–44",
		"45–49",
		"50+",
		"Unknown"
	];
	return [...counts].sort(([a], [b]) => dimension === "age" ? ageOrder.indexOf(a) - ageOrder.indexOf(b) : a === "Unknown" ? 1 : b === "Unknown" ? -1 : a.localeCompare(b));
}
//#endregion
//#region src/api/reports/premiumPayments.ts
function getPremiumPayments(start, end, signal) {
	return getJSON(`/api/v1/dashboard/premium-payments?${new URLSearchParams({
		start,
		end
	})}`, { signal });
}
//#endregion
//#region src/components/reports/premiumPaymentsData.ts
var premiumColumns = [
	["member_number", "Member ID"],
	["age", "Age"],
	["sex", "Sex"],
	["household_id", "Household ID"],
	["payment_status", "Premium payment status"],
	["premium_paid", "Premium paid (UGX)"],
	["scheme", "Scheme"],
	["group_name", "Group"],
	["facility_name", "Health facility"],
	["facility_type", "Health facility type"],
	["facility_category", "Health facility category"],
	["bureau", "Affiliated bureau"],
	["district", "District"],
	["region", "Region"],
	["date", "Date"],
	["cover_period", "Cover period"],
	["cover_start", "Cover start"],
	["cover_end", "Cover end"],
	["payment_method", "Payment method"]
];
var groupingOptions = premiumColumns.filter(([key]) => ![
	"premium_paid",
	"cover_start",
	"cover_end"
].includes(key)).map(([id, label]) => ({
	id,
	label
}));
function preparePremiumRows(rows, units, scope, status) {
	const match = hierarchyMatcher(units);
	const geography = (unitID, level) => units.find((unit) => unit.hierarchy_level === level && match(unitID, unit.id))?.org_unit_name ?? "";
	return rows.filter((row) => (!scope || match(row.unit_id, Number(scope))) && (status === "payments" ? row.household_payment > 0 : !status || row.payment_status === status)).map((row) => ({
		...row,
		sex: row.sex?.toLowerCase() === "male" ? "M" : row.sex?.toLowerCase() === "female" ? "F" : row.sex,
		district: geography(row.unit_id, 3),
		region: geography(row.unit_id, 2)
	}));
}
function aggregatePremiumRows(rows, dimensions) {
	const groups = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const values = dimensions.map((key) => row[key]);
		const key = JSON.stringify(values);
		let group = groups.get(key);
		if (!group) {
			group = {
				values,
				members: /* @__PURE__ */ new Set(),
				payments: /* @__PURE__ */ new Set(),
				amount: 0
			};
			groups.set(key, group);
		}
		group.members.add(row.member_id);
		if (row.payment_id !== null) group.payments.add(`${row.invoice_id}:${row.payment_id}`);
		group.amount += row.premium_paid;
	}
	return [...groups.values()].map((group) => [
		...group.values,
		group.members.size,
		group.payments.size,
		group.amount
	]);
}
function premiumValue(key, value) {
	if (value == null || value === "") return "";
	if ([
		"date",
		"cover_start",
		"cover_end"
	].includes(key)) return String(value).slice(0, 10).split("-").reverse().join("-");
	if (key === "premium_paid") return Number(value).toLocaleString("en-UG", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	if (key === "cover_period") return {
		MONTHLY: "Monthly",
		QUARTERLY: "Quarterly",
		SEMI_ANNUALLY: "Semi-annual",
		ANNUALLY: "Annual"
	}[String(value).toUpperCase()] ?? String(value);
	if (key === "payment_method") return {
		CASH: "Cash",
		MOBILE_MONEY: "Mobile Money",
		BANK_TRANSFER: "Bank transfer",
		CARD: "Card",
		CHEQUE: "Cheque"
	}[String(value).toUpperCase()] ?? String(value);
	return String(value);
}
//#endregion
//#region src/components/reports/PremiumPaymentsReport.tsx
function PremiumPaymentsReport({ units, start, end, scope, revision, reportRef, onStatusChange }) {
	const [rows, setRows] = useState([]);
	const [loading, setLoading] = useState(true), [error, setError] = useState("");
	const [updated, setUpdated] = useState(null);
	const [status, setStatus] = useState("payments");
	const [grouping, setGrouping] = useState([]);
	const [page, setPage] = useState(1), [pageSize, setPageSize] = useState(25);
	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError("");
		setRows([]);
		getPremiumPayments(start, end, controller.signal).then((data) => {
			if (!controller.signal.aborted) {
				setRows(data);
				setUpdated(/* @__PURE__ */ new Date());
			}
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(cause.message);
		}).finally(() => {
			if (!controller.signal.aborted) setLoading(false);
		});
		return () => controller.abort();
	}, [
		start,
		end,
		revision
	]);
	useEffect(() => {
		onStatusChange({
			loading,
			error,
			updated
		});
	}, [
		loading,
		error,
		updated,
		onStatusChange
	]);
	useEffect(() => {
		setPage(1);
	}, [
		start,
		end,
		scope,
		revision,
		status,
		grouping
	]);
	const filtered = useMemo(() => preparePremiumRows(rows, units, scope, status), [
		rows,
		units,
		scope,
		status
	]);
	const headers = grouping.length ? [
		...grouping.map((item) => [item.id, item.label]),
		["members", "Members"],
		["payments", "Payments"],
		["premium_paid", "Premium paid (UGX)"]
	] : premiumColumns;
	const records = grouping.length ? aggregatePremiumRows(filtered, grouping.map((item) => item.id)) : filtered.map((row) => premiumColumns.map(([key]) => row[key]));
	const formatted = records.map((row) => row.map((value, index) => premiumValue(headers[index][0], value)));
	useImperativeHandle(reportRef, () => ({ exportCSV: () => {
		const escape = (value) => `"${value.replace(/^[=+@\-]/, "'$&").replaceAll("\"", "\"\"")}"`;
		const csv = [headers.map(([, label]) => label), ...formatted].map((row) => row.map(escape).join(",")).join("\r\n");
		const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = `cbhi-premium-payments-${end}.csv`;
		link.click();
		URL.revokeObjectURL(url);
	} }));
	return /* @__PURE__ */ jsxs("section", {
		"aria-label": "Premium payments report",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "premium-report-controls",
				children: [/* @__PURE__ */ jsxs(Select, {
					id: "premium-report-status",
					labelText: "Premium payment status",
					value: status,
					onChange: (event) => setStatus(event.target.value),
					children: [
						/* @__PURE__ */ jsx(SelectItem, {
							value: "payments",
							text: "Members with payments"
						}),
						/* @__PURE__ */ jsx(SelectItem, {
							value: "",
							text: "All statuses"
						}),
						[
							"Paid",
							"Unpaid",
							"Overdue",
							"Waived/free",
							"Partial"
						].map((value) => /* @__PURE__ */ jsx(SelectItem, {
							value,
							text: value
						}, value))
					]
				}), /* @__PURE__ */ jsx(MultiSelect, {
					id: "premium-report-grouping",
					titleText: "Aggregate by",
					label: "Member payment details",
					items: groupingOptions,
					itemToString: (item) => item?.label ?? "",
					selectedItems: grouping,
					onChange: ({ selectedItems }) => setGrouping(selectedItems ?? [])
				})]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "overview-detail-note",
				children: "Premium paid is each household payment divided by the members linked to its invoice cover period. Dates filter completed payments; unpaid invoices use invoice date. Status is as of the selected end date; partial payments remain Partial even when overdue. Zero-value invoices show Waived/free. Service co-payments are excluded. Missing facility metadata is left blank."
			}),
			loading ? /* @__PURE__ */ jsx("div", {
				role: "status",
				"aria-label": "Loading premium payments report",
				children: /* @__PURE__ */ jsx(DataTableSkeleton, {
					columnCount: headers.length,
					rowCount: 10,
					showHeader: false,
					showToolbar: false
				})
			}) : error ? /* @__PURE__ */ jsx(InlineNotification, {
				kind: "error",
				title: "Could not load premium payments report",
				subtitle: error,
				hideCloseButton: true
			}) : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("p", {
				className: "premium-report-summary",
				role: "status",
				children: [
					new Set(filtered.map((row) => row.member_id)).size.toLocaleString(),
					" members · ",
					filtered.reduce((total, row) => total + row.premium_paid, 0).toLocaleString("en-UG", {
						minimumFractionDigits: 2,
						maximumFractionDigits: 2
					}),
					" UGX paid"
				]
			}), /* @__PURE__ */ jsxs(TableContainer, {
				className: "membership-table-container",
				children: [/* @__PURE__ */ jsx("div", {
					className: "membership-table-scroll",
					tabIndex: 0,
					role: "region",
					"aria-label": "Premium payments table, scroll to see all columns",
					children: /* @__PURE__ */ jsxs(Table, {
						size: "md",
						useZebraStyles: true,
						"aria-label": "Premium payments report results",
						children: [/* @__PURE__ */ jsx(TableHead, { children: /* @__PURE__ */ jsx(TableRow, { children: headers.map(([key, label]) => /* @__PURE__ */ jsx(TableHeader, {
							scope: "col",
							children: label
						}, key)) }) }), /* @__PURE__ */ jsxs(TableBody, { children: [formatted.slice((page - 1) * pageSize, page * pageSize).map((row, index) => /* @__PURE__ */ jsx(TableRow, { children: row.map((value, cell) => /* @__PURE__ */ jsx(TableCell, { children: value }, headers[cell][0])) }, index)), !records.length && /* @__PURE__ */ jsx(TableRow, { children: /* @__PURE__ */ jsx(TableCell, {
							colSpan: headers.length,
							children: "No premium records match these filters."
						}) })] })]
					})
				}), /* @__PURE__ */ jsx(Pagination, {
					page,
					pageSize,
					pageSizes: [
						10,
						25,
						50,
						100
					],
					totalItems: records.length,
					itemsPerPageText: "Rows per page:",
					backwardText: "Previous page",
					forwardText: "Next page",
					onChange: ({ page, pageSize }) => {
						setPage(page);
						setPageSize(pageSize);
					}
				})]
			})] })
		]
	});
}
//#endregion
//#region src/components/reports/MembershipReport.tsx
var columns = [
	["household_id", "Household ID"],
	["member_number", "Member number"],
	["enrollment_date", "Enrollment date"],
	["sex", "Sex"],
	["age", "Age"],
	["group_name", "Group"],
	["scheme", "Scheme"],
	["facility_name", "Health facility name"],
	["facility_type", "Level of Care"],
	["bureau", "Affiliated bureau"],
	["status", "Status"]
];
function displayEnrollmentDate(value) {
	if (!value) return "";
	const [year, month, day] = value.slice(0, 10).split("-");
	return `${day}-${month}-${year}`;
}
function displaySex(value) {
	switch (value.trim().toLowerCase()) {
		case "male": return "M";
		case "female": return "F";
		default: return value;
	}
}
function MembershipReport({ units, start, end, scope, revision, reportRef, onStatusChange }) {
	const [rows, setRows] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState("");
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(25);
	const [updated, setUpdated] = useState(null);
	const match = useMemo(() => hierarchyMatcher(units), [units]);
	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError("");
		setRows([]);
		getMembershipReport(controller.signal).then((data) => {
			if (!controller.signal.aborted) {
				setRows(data);
				setUpdated(/* @__PURE__ */ new Date());
			}
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(cause.message);
		}).finally(() => {
			if (!controller.signal.aborted) setLoading(false);
		});
		return () => controller.abort();
	}, [revision]);
	useEffect(() => {
		setPage(1);
	}, [
		start,
		end,
		scope,
		revision
	]);
	useEffect(() => {
		onStatusChange({
			loading,
			error,
			updated
		});
	}, [
		loading,
		error,
		updated,
		onStatusChange
	]);
	const geography = (row, level) => units.find((unit) => unit.hierarchy_level === level && match(row.unit_id, unit.id))?.org_unit_name ?? "";
	const filtered = rows.filter((row) => (!scope || match(row.unit_id, Number(scope))) && !!row.enrollment_date && row.enrollment_date >= start && row.enrollment_date <= end);
	const exportCSV = () => {
		const escape = (value) => `"${String(value ?? "").replace(/^[=+@\-]/, "'$&").replaceAll("\"", "\"\"")}"`;
		const records = [[
			...columns.map(([, label]) => label),
			"Region",
			"District"
		], ...filtered.map((row) => [
			...columns.map(([key]) => key === "sex" ? displaySex(row.sex) : key === "enrollment_date" ? displayEnrollmentDate(row.enrollment_date) : row[key]),
			geography(row, 2),
			geography(row, 3)
		])];
		const url = URL.createObjectURL(new Blob(["﻿" + records.map((record) => record.map(escape).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = "cbhi-membership.csv";
		link.click();
		URL.revokeObjectURL(url);
	};
	useImperativeHandle(reportRef, () => ({ exportCSV }));
	return /* @__PURE__ */ jsx("section", {
		className: "membership-report",
		"aria-label": "Membership report",
		children: loading ? /* @__PURE__ */ jsx("div", {
			role: "status",
			"aria-label": "Loading membership report",
			children: /* @__PURE__ */ jsx(DataTableSkeleton, {
				columnCount: columns.length + 2,
				rowCount: 10,
				showHeader: false,
				showToolbar: false
			})
		}) : error ? /* @__PURE__ */ jsx(InlineNotification, {
			kind: "error",
			title: "Could not load membership report",
			subtitle: error,
			hideCloseButton: true
		}) : /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsxs(TableContainer, {
			className: "membership-table-container",
			children: [/* @__PURE__ */ jsx("div", {
				className: "membership-table-scroll",
				tabIndex: 0,
				role: "region",
				"aria-label": "Membership report table, scroll to see all columns",
				children: /* @__PURE__ */ jsxs(Table, {
					size: "md",
					useZebraStyles: true,
					"aria-label": "Membership report results",
					children: [/* @__PURE__ */ jsx(TableHead, { children: /* @__PURE__ */ jsxs(TableRow, { children: [
						columns.map(([key, label]) => /* @__PURE__ */ jsx(TableHeader, {
							scope: "col",
							children: label
						}, key)),
						/* @__PURE__ */ jsx(TableHeader, {
							scope: "col",
							children: "Region"
						}),
						/* @__PURE__ */ jsx(TableHeader, {
							scope: "col",
							children: "District"
						})
					] }) }), /* @__PURE__ */ jsxs(TableBody, { children: [filtered.slice((page - 1) * pageSize, page * pageSize).map((row, index) => /* @__PURE__ */ jsxs(TableRow, { children: [
						columns.map(([key]) => /* @__PURE__ */ jsx(TableCell, { children: row[key] == null || row[key] === "" ? "" : key === "sex" ? displaySex(row.sex) : key === "enrollment_date" ? displayEnrollmentDate(row.enrollment_date) : row[key] }, key)),
						/* @__PURE__ */ jsx(TableCell, { children: geography(row, 2) }),
						/* @__PURE__ */ jsx(TableCell, { children: geography(row, 3) })
					] }, `${row.member_id}-${index}`)), !filtered.length && /* @__PURE__ */ jsx(TableRow, { children: /* @__PURE__ */ jsx(TableCell, {
						colSpan: columns.length + 2,
						children: "No members match these filters."
					}) })] })]
				})
			}), /* @__PURE__ */ jsx(Pagination, {
				page,
				pageSize,
				pageSizes: [
					10,
					25,
					50,
					100
				],
				totalItems: filtered.length,
				itemsPerPageText: "Rows per page:",
				backwardText: "Previous page",
				forwardText: "Next page",
				onChange: ({ page, pageSize }) => {
					setPage(page);
					setPageSize(pageSize);
				}
			})]
		}) })
	});
}
//#endregion
//#region src/components/reports/DashboardPage.tsx
var empty = {
	units: [],
	metrics: []
};
var number = (value) => value.toLocaleString("en-UG");
var dateString = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
var today = () => dateString(/* @__PURE__ */ new Date());
var icons = [
	UserMultiple,
	UserFollow,
	UserMultiple,
	Renew,
	Umbrella,
	Hospital,
	ChartLine,
	ChartLine
];
function IndicatorCard({ label, value, definition, note, index }) {
	const [dismissed, setDismissed] = useState(false);
	const Icon = icons[index];
	const definitionID = `performance-definition-${index}`;
	return /* @__PURE__ */ jsxs("article", {
		className: `performance-stat tone-${index}${dismissed ? " tooltip-dismissed" : ""}`,
		tabIndex: 0,
		"aria-describedby": definitionID,
		onMouseEnter: () => setDismissed(false),
		onFocus: () => setDismissed(false),
		onKeyDown: (event) => {
			if (event.key === "Escape") setDismissed(true);
		},
		children: [
			/* @__PURE__ */ jsx("span", {
				className: "performance-stat-icon",
				"aria-hidden": "true",
				children: /* @__PURE__ */ jsx(Icon, { size: 23 })
			}),
			/* @__PURE__ */ jsxs("h2", { children: [
				label,
				" ",
				/* @__PURE__ */ jsx(Information, {
					size: 12,
					"aria-hidden": "true"
				})
			] }),
			/* @__PURE__ */ jsx("strong", { children: value }),
			/* @__PURE__ */ jsx("p", {
				className: "performance-stat-note",
				children: note
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "performance-definition",
				id: definitionID,
				role: "tooltip",
				children: [/* @__PURE__ */ jsx("strong", { children: label }), /* @__PURE__ */ jsx("p", { children: definition })]
			})
		]
	});
}
function Panel({ title, children, className = "", action }) {
	return /* @__PURE__ */ jsxs("article", {
		className: `dashboard-card overview-panel ${className}`,
		children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("h2", { children: title }), action] }), children]
	});
}
function EmptyReport({ children }) {
	return /* @__PURE__ */ jsxs("div", {
		className: "overview-unavailable",
		children: [/* @__PURE__ */ jsx(Information, { size: 22 }), /* @__PURE__ */ jsx("p", { children })]
	});
}
function DemographicsChart({ metrics }) {
	const [dimension, setDimension] = useState("age");
	const tabs = [
		["age", "Age group"],
		["gender", "Gender"],
		["education", "Education"]
	];
	const label = tabs.find(([key]) => key === dimension)[1];
	const values = summarizeDemographics(metrics, dimension);
	const ageGroups = [
		"0–4",
		"5–9",
		"10–14",
		"15–19",
		"20–24",
		"25–29",
		"30–34",
		"35–39",
		"40–44",
		"45–49",
		"50+"
	];
	const counts = new Map(values);
	const buckets = dimension === "age" && values.length ? [...ageGroups.map((name) => [name, counts.get(name) ?? 0]), ...values.filter(([name]) => !ageGroups.includes(name))] : values;
	const tick = Math.max(1, Math.ceil(Math.max(1, ...buckets.map(([, count]) => count)) / 4));
	const maximum = tick * 4;
	const width = Math.max(300, buckets.length * 48 + 40);
	const step = (width - 40) / Math.max(1, buckets.length);
	return /* @__PURE__ */ jsxs("div", {
		className: "overview-demographics",
		children: [/* @__PURE__ */ jsx("div", {
			className: "demographics-tabs",
			role: "group",
			"aria-label": "Demographic breakdown",
			children: tabs.map(([key, name]) => /* @__PURE__ */ jsx("button", {
				type: "button",
				"aria-pressed": key === dimension,
				className: key === dimension ? "selected" : "",
				onClick: () => setDimension(key),
				children: name
			}, key))
		}), buckets.length ? /* @__PURE__ */ jsx("div", {
			className: "demographics-chart-container",
			children: /* @__PURE__ */ jsxs("svg", {
				className: "demographics-chart",
				viewBox: `0 0 ${width} 145`,
				role: "img",
				"aria-label": `${label} of registered members: ${buckets.map(([name, count]) => `${name}: ${number(count)}`).join(", ")}`,
				children: [
					[
						0,
						1,
						2,
						3,
						4
					].map((index) => /* @__PURE__ */ jsxs("g", { children: [/* @__PURE__ */ jsx("line", {
						x1: "28",
						x2: width - 8,
						y1: 112 - index * 23,
						y2: 112 - index * 23,
						stroke: "#e8edf3"
					}), /* @__PURE__ */ jsx("text", {
						x: "20",
						y: 115 - index * 23,
						textAnchor: "end",
						children: number(index * tick)
					})] }, index)),
					/* @__PURE__ */ jsx("line", {
						x1: "28",
						x2: "28",
						y1: "20",
						y2: "112",
						stroke: "#d6e1ed"
					}),
					buckets.map(([name, count], index) => {
						const height = count / maximum * 92;
						const x = 28 + step * index + step / 2;
						return /* @__PURE__ */ jsxs("g", { children: [
							/* @__PURE__ */ jsx("rect", {
								x: x - step * .31,
								y: 112 - height,
								width: step * .62,
								height,
								fill: "#73b9ff",
								children: /* @__PURE__ */ jsx("title", { children: `${name}: ${number(count)} members` })
							}),
							/* @__PURE__ */ jsx("text", {
								className: "demographics-count",
								x,
								y: 106 - height,
								textAnchor: "middle",
								children: number(count)
							}),
							/* @__PURE__ */ jsx("text", {
								x,
								y: "132",
								textAnchor: "middle",
								children: name
							})
						] }, name);
					})
				]
			})
		}) : /* @__PURE__ */ jsx(EmptyReport, { children: "No demographic breakdown available." })]
	});
}
function FinancialSummary({ premiums, costs, available }) {
	const difference = premiums - costs;
	const maximum = Math.max(1, premiums, costs);
	const currency = (value) => available ? `UGX ${number(value)}` : "—";
	return /* @__PURE__ */ jsxs("div", {
		className: "financial-summary",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "financial-totals",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "financial-total premiums",
						children: [/* @__PURE__ */ jsx("span", { children: "Premiums collected" }), /* @__PURE__ */ jsx("strong", { children: currency(premiums) })]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "financial-total costs",
						children: [/* @__PURE__ */ jsx("span", { children: "Utilization Costs" }), /* @__PURE__ */ jsx("strong", { children: currency(costs) })]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: `financial-total ${difference < 0 ? "negative" : "positive"}`,
						children: [/* @__PURE__ */ jsx("span", { children: "Premiums less service costs" }), /* @__PURE__ */ jsx("strong", { children: currency(difference) })]
					})
				]
			}),
			available && /* @__PURE__ */ jsxs("div", {
				className: "financial-comparison",
				role: "img",
				"aria-label": `Premiums collected: ${currency(premiums)}. Utilization Costs: ${currency(costs)}.`,
				children: [[[
					"Premiums collected",
					premiums,
					"premiums"
				], [
					"Covered service costs",
					costs,
					"costs"
				]].map(([label, value, tone]) => /* @__PURE__ */ jsxs("div", {
					className: "financial-bar-row",
					children: [
						/* @__PURE__ */ jsx("span", { children: label }),
						/* @__PURE__ */ jsx("div", {
							className: "financial-bar-track",
							children: /* @__PURE__ */ jsx("i", {
								className: String(tone),
								style: { width: `${Math.max(0, Number(value)) / maximum * 100}%` }
							})
						}),
						/* @__PURE__ */ jsx("strong", { children: currency(Number(value)) })
					]
				}, label)), /* @__PURE__ */ jsx("p", {
					className: "financial-cost-share",
					children: premiums > 0 ? `Service costs represent ${percent(costs, premiums)} of premiums collected.` : "No premiums collected in the selected period."
				})]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "overview-detail-note",
				children: "Completed premium payments and recorded utilization Costs in the selected period and geography. The difference excludes other income and expenses."
			})
		]
	});
}
function DashboardPage({ accountName, toolbarTarget }) {
	const premiumsRef = useRef(null);
	const [premiumsStatus, setPremiumsStatus] = useState({
		loading: true,
		error: "",
		updated: null
	});
	const membershipRef = useRef(null);
	const [membershipStatus, setMembershipStatus] = useState({
		loading: true,
		error: "",
		updated: null
	});
	const [tab, setTab] = useState("overview");
	const [data, setData] = useState(empty), [loading, setLoading] = useState(true), [error, setError] = useState("");
	const [revision, setRevision] = useState(0), [start, setStart] = useState(`${today().slice(0, 4)}-01-01`), [end, setEnd] = useState(today());
	const [period, setPeriod] = useState("Current Year");
	const [region, setRegion] = useState(""), [district, setDistrict] = useState(""), [facility, setFacility] = useState("");
	const [updated, setUpdated] = useState(null);
	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError("");
		getDashboard(start, end, controller.signal).then((report) => {
			if (!controller.signal.aborted) {
				setData(report);
				setUpdated(/* @__PURE__ */ new Date());
			}
		}).catch((cause) => {
			if (!controller.signal.aborted) {
				setData(empty);
				setError(cause.message);
			}
		}).finally(() => {
			if (!controller.signal.aborted) setLoading(false);
		});
		return () => controller.abort();
	}, [
		start,
		end,
		revision
	]);
	const inScope = useMemo(() => hierarchyMatcher(data.units), [data.units]);
	const scope = facility || district || region;
	const scoped = useMemo(() => data.metrics.filter((row) => !scope || inScope(row.unit_id, Number(scope))), [
		data,
		scope,
		inScope
	]);
	const totals = summarize(scoped);
	const regions = data.units.filter((u) => u.hierarchy_level === 2);
	const districts = data.units.filter((u) => u.hierarchy_level === 3 && (!region || inScope(u.id, Number(region))));
	const facilities = data.units.filter((u) => u.hierarchy_level === 6 && (!(district || region) || inScope(u.id, Number(district || region))));
	const implementing = facilities.filter((u) => (!facility || u.id === Number(facility)) && scoped.some((row) => row.enrolled > 0 && inScope(row.unit_id, u.id)));
	const scopeName = data.units.find((u) => u.id === Number(scope))?.org_unit_name ?? "All assigned facilities";
	const monthly = /* @__PURE__ */ new Map();
	scoped.forEach((row) => row.trend.forEach((p) => monthly.set(p.month, (monthly.get(p.month) ?? 0) + p.enrolled)));
	const points = [...monthly].sort(([a], [b]) => a.localeCompare(b));
	const max = Math.max(1, ...points.map(([, v]) => v));
	const available = !loading && !error;
	const cards = [
		[
			"Ever enrolled members",
			number(totals.enrolled),
			"Distinct current member records enrolled on or before the period end.",
			`${percent(totals.enrolled, totals.registered)} of registered members`
		],
		[
			"Currently enrolled members",
			number(totals.active),
			"Active, living members with an active package enrollment covering the period end. Uses current record statuses.",
			`${percent(totals.active, totals.registered)} of registered members`
		],
		[
			"Retention rate",
			percent(totals.active, totals.enrolled),
			"Currently enrolled members ÷ ever enrolled members × 100, using the selected reporting period end and organisation scope.",
			"Currently enrolled / ever enrolled"
		],
		[
			"CBHI coverage",
			"—",
			"Active covered members ÷ target population for the selected geography × 100.",
			"Target population not configured"
		],
		[
			"Implementing facilities",
			number(implementing.length),
			"Facilities in the organisation hierarchy with enrolled members at that facility or its descendants.",
			"Of assigned facilities"
		],
		[
			"Utilization rate",
			percent(totals.users, totals.active),
			"Distinct active members with services recorded in completed encounters during the period ÷ active members at period end × 100.",
			"Active members accessing services"
		],
		[
			"Utilization ratio",
			percent(totals.costs, totals.premiums),
			"Utilization cost (covered service costs) ÷ premiums collected × 100 for the selected period and organisation scope. Undefined when no premiums are collected.",
			"Utilization cost / premiums collected"
		]
	];
	const changeScope = (update) => {
		update();
	};
	const setPreset = (label) => {
		setPeriod(label);
		if (label === "Custom") return;
		const now = /* @__PURE__ */ new Date();
		let from = new Date(now.getFullYear(), 0, 1), to = now;
		if (label === "Current Month") from = new Date(now.getFullYear(), now.getMonth(), 1);
		if (label === "Last Month") {
			from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
			to = new Date(now.getFullYear(), now.getMonth(), 0);
		}
		if (label === "Current Quarter") from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
		setStart(dateString(from));
		setEnd(dateString(to));
	};
	const exportReport = () => {
		const csv = [[
			"Indicator",
			"Value",
			"Scope",
			"Period start",
			"Period end"
		], ...cards.map(([label, value]) => [
			label,
			value,
			scopeName,
			start,
			end
		])].map((row) => row.map((value) => `"${value.replaceAll("\"", "\"\"")}"`).join(",")).join("\r\n");
		const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = `cbhi-overview-${end}.csv`;
		link.click();
		URL.revokeObjectURL(url);
	};
	const reportStatus = tab === "premiums" ? premiumsStatus : tab === "membership" ? membershipStatus : {
		loading,
		error,
		updated
	};
	const navigation = /* @__PURE__ */ jsx("div", {
		className: "dashboard-report-tabs",
		role: "group",
		"aria-label": "Dashboard reports",
		children: [
			"overview",
			"membership",
			"premiums"
		].map((value) => /* @__PURE__ */ jsx("button", {
			"aria-pressed": tab === value,
			onClick: () => setTab(value),
			children: value === "overview" ? "Overview" : value === "membership" ? "Membership" : "Premium payments"
		}, value))
	});
	const toolbar = /* @__PURE__ */ jsxs("header", {
		className: "overview-toolbar",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "dashboard-header-navigation",
			children: [navigation, /* @__PURE__ */ jsx("p", { children: scopeName })]
		}), /* @__PURE__ */ jsxs("div", {
			className: "overview-toolbar-actions",
			children: [
				/* @__PURE__ */ jsxs("label", { children: ["From", /* @__PURE__ */ jsx("input", {
					type: "date",
					value: start,
					max: end,
					onChange: (e) => {
						setStart(e.target.value);
						setPeriod("Custom");
					}
				})] }),
				/* @__PURE__ */ jsx("span", {
					className: "date-separator",
					children: "–"
				}),
				/* @__PURE__ */ jsxs("label", { children: ["To", /* @__PURE__ */ jsx("input", {
					type: "date",
					value: end,
					min: start,
					max: today(),
					onChange: (e) => {
						setEnd(e.target.value);
						setPeriod("Custom");
					}
				})] }),
				/* @__PURE__ */ jsxs("span", {
					className: "overview-updated",
					children: [/* @__PURE__ */ jsx("i", {}), reportStatus.loading ? "Updating…" : reportStatus.error ? "Update failed" : reportStatus.updated ? `Updated ${reportStatus.updated.toLocaleTimeString("en-UG", {
						hour: "2-digit",
						minute: "2-digit"
					})}` : "Not loaded"]
				}),
				/* @__PURE__ */ jsx("button", {
					className: "overview-refresh",
					"aria-label": "Refresh dashboard",
					onClick: () => setRevision((v) => v + 1),
					disabled: reportStatus.loading,
					children: /* @__PURE__ */ jsx(Renew, { size: 17 })
				}),
				/* @__PURE__ */ jsxs("button", {
					className: "overview-export",
					onClick: () => tab === "premiums" ? premiumsRef.current?.exportCSV() : tab === "membership" ? membershipRef.current?.exportCSV() : exportReport(),
					disabled: reportStatus.loading || !!reportStatus.error,
					children: [/* @__PURE__ */ jsx(Download, { size: 16 }), "Export"]
				})
			]
		})]
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "dashboard-page performance-dashboard",
		"aria-label": `CBHI overview for ${accountName}`,
		children: [
			toolbarTarget === void 0 ? toolbar : toolbarTarget ? createPortal(toolbar, toolbarTarget) : null,
			/* @__PURE__ */ jsxs("section", {
				className: "performance-filters",
				"aria-label": "Dashboard filters",
				children: [
					/* @__PURE__ */ jsxs("label", { children: ["Region", /* @__PURE__ */ jsxs("select", {
						value: region,
						onChange: (e) => changeScope(() => {
							setRegion(e.target.value);
							setDistrict("");
							setFacility("");
						}),
						children: [/* @__PURE__ */ jsx("option", {
							value: "",
							children: "All assigned regions"
						}), regions.map((u) => /* @__PURE__ */ jsx("option", {
							value: u.id,
							children: u.org_unit_name
						}, u.id))]
					})] }),
					/* @__PURE__ */ jsxs("label", { children: ["District", /* @__PURE__ */ jsxs("select", {
						value: district,
						onChange: (e) => changeScope(() => {
							setDistrict(e.target.value);
							setFacility("");
						}),
						children: [/* @__PURE__ */ jsx("option", {
							value: "",
							children: "All assigned districts"
						}), districts.map((u) => /* @__PURE__ */ jsx("option", {
							value: u.id,
							children: u.org_unit_name
						}, u.id))]
					})] }),
					/* @__PURE__ */ jsxs("label", { children: ["Facility", /* @__PURE__ */ jsxs("select", {
						value: facility,
						onChange: (e) => changeScope(() => setFacility(e.target.value)),
						children: [/* @__PURE__ */ jsx("option", {
							value: "",
							children: "All assigned facilities"
						}), facilities.map((u) => /* @__PURE__ */ jsx("option", {
							value: u.id,
							children: u.org_unit_name
						}, u.id))]
					})] }),
					/* @__PURE__ */ jsx("div", {
						className: "overview-periods",
						"aria-label": "Reporting period",
						children: [
							"Current Month",
							"Last Month",
							"Current Quarter",
							"Current Year",
							"Custom"
						].map((label) => /* @__PURE__ */ jsx("button", {
							className: period === label ? "selected" : "",
							"aria-pressed": period === label,
							onClick: () => setPreset(label),
							children: label
						}, label))
					}),
					scope && /* @__PURE__ */ jsx("button", {
						className: "overview-reset",
						onClick: () => changeScope(() => {
							setRegion("");
							setDistrict("");
							setFacility("");
						}),
						children: "Reset geography"
					})
				]
			}),
			/* @__PURE__ */ jsx("div", {
				hidden: tab !== "membership",
				children: /* @__PURE__ */ jsx(MembershipReport, {
					units: data.units,
					start,
					end,
					scope,
					revision,
					reportRef: membershipRef,
					onStatusChange: setMembershipStatus
				})
			}),
			/* @__PURE__ */ jsx("div", {
				hidden: tab !== "premiums",
				children: /* @__PURE__ */ jsx(PremiumPaymentsReport, {
					units: data.units,
					start,
					end,
					scope,
					revision,
					reportRef: premiumsRef,
					onStatusChange: setPremiumsStatus
				})
			}),
			/* @__PURE__ */ jsxs("div", {
				hidden: tab !== "overview",
				children: [
					error && /* @__PURE__ */ jsxs("div", {
						className: "performance-error",
						children: [/* @__PURE__ */ jsx(InlineNotification, {
							kind: "error",
							lowContrast: true,
							title: "Could not load dashboard",
							subtitle: error,
							hideCloseButton: true
						}), /* @__PURE__ */ jsx("button", {
							onClick: () => setRevision((v) => v + 1),
							children: "Try again"
						})]
					}),
					/* @__PURE__ */ jsx("section", {
						className: "performance-stats",
						"aria-label": "Performance indicators",
						"aria-busy": loading,
						children: cards.map(([label, value, definition, note], index) => /* @__PURE__ */ jsx(IndicatorCard, {
							label,
							value: available ? value : "—",
							definition,
							note: available ? note : "Awaiting dashboard data",
							index: index + 1
						}, label))
					}),
					/* @__PURE__ */ jsxs("section", {
						className: "overview-primary",
						children: [/* @__PURE__ */ jsxs(Panel, {
							title: "Member demographics",
							children: [/* @__PURE__ */ jsx("p", {
								className: "overview-detail-note",
								children: "Registered members · age at period end"
							}), loading ? /* @__PURE__ */ jsx("p", {
								className: "performance-empty",
								role: "status",
								children: "Loading demographics…"
							}) : error ? /* @__PURE__ */ jsx(EmptyReport, { children: "Demographics could not be loaded." }) : !totals.registered ? /* @__PURE__ */ jsx(EmptyReport, { children: "No registered members in this scope." }) : /* @__PURE__ */ jsx(DemographicsChart, { metrics: scoped })]
						}), /* @__PURE__ */ jsxs(Panel, {
							title: "Enrollment trend",
							className: "performance-enrollment",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "performance-legend",
								children: [/* @__PURE__ */ jsx("i", {}), "Cumulative members"]
							}), loading ? /* @__PURE__ */ jsx("p", {
								className: "performance-empty",
								role: "status",
								children: "Loading enrollment…"
							}) : points.length ? /* @__PURE__ */ jsxs("svg", {
								viewBox: "0 0 420 220",
								role: "img",
								"aria-label": `Cumulative enrollment: ${points.map(([m, v]) => `${m}: ${v}`).join(", ")}`,
								children: [
									[
										0,
										.25,
										.5,
										.75,
										1
									].map((f) => /* @__PURE__ */ jsxs("g", { children: [/* @__PURE__ */ jsx("line", {
										x1: "35",
										x2: "400",
										y1: 175 - f * 140,
										y2: 175 - f * 140,
										stroke: "#e8edf3"
									}), /* @__PURE__ */ jsx("text", {
										x: "27",
										y: 179 - f * 140,
										textAnchor: "end",
										children: number(Math.round(max * f))
									})] }, f)),
									/* @__PURE__ */ jsx("polyline", {
										fill: "none",
										stroke: "#0869ad",
										strokeWidth: "2.5",
										points: points.map(([, v], i) => `${35 + i / Math.max(1, points.length - 1) * 365},${175 - v / max * 140}`).join(" ")
									}),
									points.map(([m, v], i) => /* @__PURE__ */ jsxs("g", { children: [/* @__PURE__ */ jsx("circle", {
										cx: 35 + i / Math.max(1, points.length - 1) * 365,
										cy: 175 - v / max * 140,
										r: "4",
										fill: "#0869ad",
										children: /* @__PURE__ */ jsxs("title", { children: [
											m,
											": ",
											number(v),
											" members"
										] })
									}), /* @__PURE__ */ jsx("text", {
										x: 35 + i / Math.max(1, points.length - 1) * 365,
										y: "199",
										textAnchor: "middle",
										children: (/* @__PURE__ */ new Date(`${m}-01T12:00:00`)).toLocaleDateString("en-UG", { month: "short" })
									})] }, m))
								]
							}) : /* @__PURE__ */ jsx("p", {
								className: "performance-empty",
								children: "No enrollment records for this scope."
							})]
						})]
					}),
					/* @__PURE__ */ jsx("section", {
						className: "overview-bottom",
						children: /* @__PURE__ */ jsx(Panel, {
							title: "Financial performance",
							children: /* @__PURE__ */ jsx(FinancialSummary, {
								premiums: totals.premiums,
								costs: totals.costs,
								available
							})
						})
					})
				]
			})
		]
	});
}
//#endregion
//#region src/pages/MemberDashboardPage.tsx
function yearsOld(dateOfBirth) {
	const birth = new Date(dateOfBirth);
	const today = /* @__PURE__ */ new Date();
	let age = today.getFullYear() - birth.getFullYear();
	if (today.getMonth() < birth.getMonth() || today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate()) age--;
	return age;
}
function MemberDashboardPage({ memberNumber, createdBy, onBack, embedded = false }) {
	const [cardPolicyID, setCardPolicyID] = useState("");
	const [generatingCard, setGeneratingCard] = useState(false);
	const [pricedServices, setPricedServices] = useState([]);
	const [priceLoading, setPriceLoading] = useState(false);
	const [chosenService, setChosenService] = useState("");
	const [member, setMember] = useState(null);
	const [eligibility, setEligibility] = useState(null);
	const [dependants, setDependants] = useState([]);
	const [isPrincipal, setIsPrincipal] = useState(false);
	const [tab, setTab] = useState("Coverage & eligibility");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [serviceQuery, setServiceQuery] = useState("");
	const [startingEncounter, setStartingEncounter] = useState(false);
	const [savingEncounter, setSavingEncounter] = useState(false);
	const [encounterError, setEncounterError] = useState("");
	const [encounterStartedToday, setEncounterStartedToday] = useState(false);
	const [encounter, setEncounter] = useState(null);
	const [encounterHistory, setEncounterHistory] = useState([]);
	const [utilizations, setUtilizations] = useState([]);
	const [addingService, setAddingService] = useState(false);
	const [savingService, setSavingService] = useState(false);
	const [utilizationError, setUtilizationError] = useState("");
	function load() {
		setLoading(true);
		setError("");
		Promise.all([listMembers(), getMemberEligibility(memberNumber)]).then(async ([members, cover]) => {
			const record = members.find((item) => item.number === memberNumber);
			if (!record) throw new Error("Member record was not found.");
			setMember(record);
			setEligibility(cover);
			setEncounterStartedToday(cover.has_encounter_today);
			loadEncounter();
			const [dependantsResult, enrollmentsResult] = await Promise.allSettled([listMemberDependants(record.id), listMemberPolicyEnrollments(record.id)]);
			if (dependantsResult.status === "fulfilled") setDependants(dependantsResult.value);
			if (enrollmentsResult.status === "fulfilled") setIsPrincipal(enrollmentsResult.value.some((item) => item.is_principal && item.status.toLowerCase() === "active"));
		}).catch((cause) => setError(cause.message)).finally(() => setLoading(false));
	}
	useEffect(load, [memberNumber]);
	const policies = eligibility?.policies ?? [];
	const services = useMemo(() => policies.flatMap((policy) => policy.services.map((service) => ({
		...service,
		policyName: policy.name,
		policyID: policy.id
	}))), [policies]);
	const visibleServices = useMemo(() => {
		const query = serviceQuery.trim().toLowerCase();
		if (!query) return services;
		return services.filter((service) => `${service.service_name} ${service.service_code} ${service.service_type} ${service.description ?? ""} ${service.policyName}`.toLowerCase().includes(query));
	}, [services, serviceQuery]);
	const name = member ? `${member.first_name} ${member.last_name}` : eligibility?.member_name ?? memberNumber;
	const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
	const activePolicy = policies[0];
	async function loadEncounter() {
		const [currentResult, historyResult] = await Promise.allSettled([getCurrentMemberEncounter(memberNumber), listMemberEncounters(memberNumber)]);
		if (historyResult.status === "fulfilled") {
			const serviceResults = await Promise.allSettled(historyResult.value.map((item) => listServiceUtilization(item.id)));
			setEncounterHistory(historyResult.value.map((item, index) => ({
				encounter: item,
				services: serviceResults[index].status === "fulfilled" ? serviceResults[index].value : []
			})));
		} else setEncounterHistory([]);
		if (currentResult.status === "rejected") {
			setEncounter(null);
			setUtilizations([]);
			return;
		}
		setEncounter(currentResult.value);
		try {
			setUtilizations(await listServiceUtilization(currentResult.value.id));
		} catch {
			setUtilizations([]);
		}
	}
	async function submitEncounter(event) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		setSavingEncounter(true);
		setEncounterError("");
		try {
			const encounter = await startEncounter({
				member_number: memberNumber,
				policy_id: Number(data.get("policy_id")),
				encounter_type: String(data.get("encounter_type")),
				notes: String(data.get("notes") || "").trim() || null,
				created_by: createdBy
			});
			setStartingEncounter(false);
			setEncounterStartedToday(true);
			setNotice(`Encounter ${encounter.encounter_number} started at ${encounter.provider_name}.`);
			await loadEncounter();
			setTab("Utilization");
		} catch (cause) {
			setEncounterError(cause instanceof Error ? cause.message : "Could not start the encounter.");
		} finally {
			setSavingEncounter(false);
		}
	}
	useEffect(() => {
		if (!addingService || !encounter) return;
		let cancelled = false;
		setPriceLoading(true);
		setPricedServices([]);
		setChosenService("");
		listEncounterServices(encounter.id).then((items) => {
			if (!cancelled) {
				setPricedServices(items);
				setChosenService(items.length ? String(items[0].policy_service_id) : "");
			}
		}).catch((cause) => {
			if (!cancelled) setUtilizationError(cause.message);
		}).finally(() => {
			if (!cancelled) setPriceLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [addingService, encounter?.id]);
	const selectedPricedService = pricedServices.find((service) => String(service.policy_service_id) === chosenService);
	async function submitUtilization(event) {
		event.preventDefault();
		if (!encounter) return;
		const data = new FormData(event.currentTarget);
		setSavingService(true);
		setUtilizationError("");
		try {
			await recordServiceUtilization(encounter.id, {
				policy_service_id: Number(data.get("policy_service_id")),
				quantity: Number(data.get("quantity")),
				authorization_number: String(data.get("authorization_number") || "").trim() || null,
				notes: String(data.get("notes") || "").trim() || null,
				created_by: createdBy
			});
			setAddingService(false);
			await loadEncounter();
		} catch (cause) {
			setUtilizationError(cause instanceof Error ? cause.message : "Could not record the service.");
		} finally {
			setSavingService(false);
		}
	}
	async function changeEncounterStatus(status) {
		if (!encounter || !window.confirm(`${status === "COMPLETED" ? "Complete" : "Cancel"} this encounter?`)) return;
		try {
			const updated = await updateEncounterStatus(encounter.id, status, createdBy);
			setEncounter(updated);
			setNotice(`Encounter ${updated.encounter_number} ${status.toLowerCase()}.`);
			await loadEncounter();
		} catch (cause) {
			setNotice(cause instanceof Error ? cause.message : "Could not update the encounter.");
		}
	}
	return /* @__PURE__ */ jsxs("main", {
		className: `member-portal-page${embedded ? " embedded" : ""}`,
		children: [/* @__PURE__ */ jsxs("div", {
			className: "member-portal-toolbar",
			children: [/* @__PURE__ */ jsxs("button", {
				onClick: onBack,
				children: [/* @__PURE__ */ jsx(ArrowLeft, { size: 18 }), " Back to members"]
			}), /* @__PURE__ */ jsx("span", { children: "Member dashboard" })]
		}), loading ? /* @__PURE__ */ jsxs("div", {
			className: "member-portal-state",
			children: [/* @__PURE__ */ jsx(Renew, {
				className: "member-portal-spinner",
				size: 28
			}), /* @__PURE__ */ jsx("p", { children: "Loading member coverage…" })]
		}) : error ? /* @__PURE__ */ jsxs("div", {
			className: "member-portal-state error",
			children: [
				/* @__PURE__ */ jsx("h2", { children: "Unable to open member" }),
				/* @__PURE__ */ jsx("p", { children: error }),
				/* @__PURE__ */ jsx("button", {
					onClick: load,
					children: "Try again"
				})
			]
		}) : member && eligibility && /* @__PURE__ */ jsxs("div", {
			className: "member-portal-canvas",
			children: [
				/* @__PURE__ */ jsxs("section", {
					className: "member-identity-card",
					children: [
						/* @__PURE__ */ jsx("div", {
							className: "member-portal-avatar",
							children: initials
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "member-identity-copy",
							children: [
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h1", { children: name }), /* @__PURE__ */ jsx("span", {
									className: `member-portal-status ${member.status.toLowerCase()}`,
									children: member.status
								})] }),
								/* @__PURE__ */ jsxs("p", { children: ["Member ID · ", member.number] }),
								/* @__PURE__ */ jsx("p", { children: member.group_name }),
								/* @__PURE__ */ jsxs("p", { children: [
									member.gender ? member.gender.charAt(0).toUpperCase() + member.gender.slice(1).toLowerCase() : "Not specified",
									" · ",
									yearsOld(member.date_of_birth),
									" years · ",
									isPrincipal ? "Principal member" : "Dependant"
								] })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "member-identity-actions",
							children: [
								policies.length > 1 && /* @__PURE__ */ jsxs("label", {
									className: "member-card-package",
									children: ["Card package", /* @__PURE__ */ jsx("select", {
										"aria-label": "Insurance card package",
										value: policies.some((policy) => String(policy.id) === cardPolicyID) ? cardPolicyID : String(activePolicy?.id ?? ""),
										onChange: (event) => setCardPolicyID(event.target.value),
										children: policies.map((policy) => /* @__PURE__ */ jsx("option", {
											value: policy.id,
											children: policy.name
										}, policy.id))
									})]
								}),
								/* @__PURE__ */ jsx("button", {
									disabled: generatingCard || !policies.length,
									onClick: async () => {
										setGeneratingCard(true);
										try {
											await downloadInsuranceCard(member.id, member.number, policies.some((policy) => String(policy.id) === cardPolicyID) ? Number(cardPolicyID) : activePolicy?.id);
										} catch (cause) {
											setNotice(cause instanceof Error ? cause.message : "Could not generate insurance card.");
										} finally {
											setGeneratingCard(false);
										}
									},
									children: generatingCard ? "Generating card…" : "Download insurance card"
								}),
								/* @__PURE__ */ jsx("button", {
									className: "member-portal-primary",
									disabled: !eligibility.eligible || !policies.length || encounterStartedToday,
									title: eligibility.encounter_active ? "This member already has an active encounter" : encounterStartedToday ? "This member already has an encounter for today" : void 0,
									onClick: () => {
										setEncounterError("");
										setStartingEncounter(true);
									},
									children: eligibility.encounter_active ? "Encounter active" : encounterStartedToday ? "Encounter recorded" : "Start encounter"
								})
							]
						})
					]
				}),
				startingEncounter && /* @__PURE__ */ jsx("div", {
					className: "encounter-modal-backdrop",
					role: "presentation",
					onMouseDown: (event) => {
						if (event.target === event.currentTarget) setStartingEncounter(false);
					},
					children: /* @__PURE__ */ jsxs("section", {
						className: "encounter-modal",
						role: "dialog",
						"aria-modal": "true",
						"aria-labelledby": "encounter-title",
						children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsx("small", { children: "Service delivery" }),
							/* @__PURE__ */ jsx("h2", {
								id: "encounter-title",
								children: "Start encounter"
							}),
							/* @__PURE__ */ jsxs("p", { children: [
								"Create an in-progress encounter for ",
								name,
								"."
							] })
						] }), /* @__PURE__ */ jsx("button", {
							"aria-label": "Close encounter form",
							onClick: () => setStartingEncounter(false),
							children: "×"
						})] }), /* @__PURE__ */ jsxs("form", {
							onSubmit: submitEncounter,
							children: [
								encounterError && /* @__PURE__ */ jsx("div", {
									className: "encounter-form-error",
									children: encounterError
								}),
								/* @__PURE__ */ jsxs("label", { children: ["Package", /* @__PURE__ */ jsx("select", {
									name: "policy_id",
									defaultValue: activePolicy?.id,
									required: true,
									children: policies.map((policy) => /* @__PURE__ */ jsxs("option", {
										value: policy.id,
										children: [
											policy.name,
											" · ",
											policy.policy_code
										]
									}, policy.id))
								})] }),
								/* @__PURE__ */ jsxs("label", { children: ["Encounter type", /* @__PURE__ */ jsxs("select", {
									name: "encounter_type",
									defaultValue: "OUTPATIENT",
									required: true,
									children: [
										/* @__PURE__ */ jsx("option", {
											value: "OUTPATIENT",
											children: "Outpatient"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "INPATIENT",
											children: "Inpatient"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "EMERGENCY",
											children: "Emergency"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "MATERNITY",
											children: "Maternity"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "DIAGNOSTIC",
											children: "Diagnostic"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "PHARMACY",
											children: "Pharmacy"
										})
									]
								})] }),
								/* @__PURE__ */ jsxs("label", {
									className: "encounter-notes",
									children: ["Notes", /* @__PURE__ */ jsx("textarea", {
										name: "notes",
										rows: 3,
										placeholder: "Optional encounter notes"
									})]
								}),
								/* @__PURE__ */ jsx("p", {
									className: "encounter-provider-note",
									children: "The provider is assigned automatically from the selected package's organisation."
								}),
								/* @__PURE__ */ jsxs("footer", { children: [/* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => setStartingEncounter(false),
									children: "Cancel"
								}), /* @__PURE__ */ jsx("button", {
									className: "member-portal-primary",
									disabled: savingEncounter,
									children: savingEncounter ? "Starting…" : "Start encounter"
								})] })
							]
						})]
					})
				}),
				addingService && encounter && /* @__PURE__ */ jsx("div", {
					className: "encounter-modal-backdrop",
					role: "presentation",
					onMouseDown: (event) => {
						if (event.target === event.currentTarget) setAddingService(false);
					},
					children: /* @__PURE__ */ jsxs("section", {
						className: "encounter-modal",
						role: "dialog",
						"aria-modal": "true",
						"aria-labelledby": "service-title",
						children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsxs("small", { children: ["Encounter ", encounter.encounter_number] }),
							/* @__PURE__ */ jsx("h2", {
								id: "service-title",
								children: "Add service"
							}),
							/* @__PURE__ */ jsxs("p", { children: [
								"Record a covered service delivered to ",
								name,
								"."
							] })
						] }), /* @__PURE__ */ jsx("button", {
							"aria-label": "Close service form",
							onClick: () => setAddingService(false),
							children: "×"
						})] }), /* @__PURE__ */ jsxs("form", {
							onSubmit: submitUtilization,
							children: [
								utilizationError && /* @__PURE__ */ jsx("div", {
									className: "encounter-form-error",
									children: utilizationError
								}),
								/* @__PURE__ */ jsxs("label", { children: ["Eligible service", /* @__PURE__ */ jsxs("select", {
									name: "policy_service_id",
									required: true,
									value: chosenService,
									disabled: priceLoading,
									onChange: (event) => setChosenService(event.target.value),
									children: [/* @__PURE__ */ jsx("option", {
										value: "",
										children: priceLoading ? "Loading service costs…" : "Select service"
									}), pricedServices.map((service) => /* @__PURE__ */ jsxs("option", {
										value: service.policy_service_id,
										children: [
											service.service_name,
											" · ",
											service.service_code
										]
									}, service.policy_service_id))]
								})] }),
								/* @__PURE__ */ jsxs("div", {
									className: "utilization-form-row",
									children: [/* @__PURE__ */ jsxs("label", { children: ["Quantity", /* @__PURE__ */ jsx("input", {
										name: "quantity",
										type: "number",
										min: "0.01",
										step: "0.01",
										defaultValue: "1",
										required: true
									})] }), /* @__PURE__ */ jsxs("label", { children: ["Unit amount (UGX)", /* @__PURE__ */ jsx("input", {
										"aria-label": "Unit amount (UGX)",
										readOnly: true,
										value: selectedPricedService ? selectedPricedService.unit_amount.toLocaleString("en-UG", { minimumFractionDigits: 2 }) : ""
									})] })]
								}),
								/* @__PURE__ */ jsxs("label", { children: ["Authorization number", /* @__PURE__ */ jsx("input", {
									name: "authorization_number",
									placeholder: "Required only for authorized services"
								})] }),
								/* @__PURE__ */ jsxs("label", { children: ["Notes", /* @__PURE__ */ jsx("textarea", {
									name: "notes",
									rows: 2,
									placeholder: "Optional service notes"
								})] }),
								/* @__PURE__ */ jsxs("footer", { children: [/* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => setAddingService(false),
									children: "Cancel"
								}), /* @__PURE__ */ jsx("button", {
									className: "member-portal-primary",
									disabled: savingService || priceLoading || !selectedPricedService,
									children: savingService ? "Recording…" : "Record service"
								})] })
							]
						})]
					})
				}),
				notice && /* @__PURE__ */ jsxs("div", {
					className: "member-portal-notice",
					children: [notice, /* @__PURE__ */ jsx("button", {
						"aria-label": "Dismiss",
						onClick: () => setNotice(""),
						children: "×"
					})]
				}),
				/* @__PURE__ */ jsx("nav", {
					className: "member-portal-tabs",
					"aria-label": "Member details",
					children: [
						"Coverage & eligibility",
						"Utilization",
						"Dependants"
					].map((item) => /* @__PURE__ */ jsx("button", {
						className: tab === item ? "active" : "",
						onClick: () => setTab(item),
						children: item
					}, item))
				}),
				tab === "Utilization" && encounter?.status === "COMPLETED" && /* @__PURE__ */ jsxs("div", {
					className: "invoice-download-bar",
					children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: "Encounter completed" }), /* @__PURE__ */ jsx("span", { children: "The invoice is ready for download." })] }), /* @__PURE__ */ jsx("button", {
						className: "member-portal-primary",
						onClick: () => downloadEncounterInvoice(encounter.id, encounter.encounter_number).catch((cause) => setNotice(cause.message)),
						children: "Download invoice PDF"
					})]
				}),
				tab === "Coverage & eligibility" && /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsxs("section", {
					className: "member-portal-card eligible-services-card",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "eligible-services-heading",
						children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", { children: "Eligible services" }), /* @__PURE__ */ jsx("p", { children: "All services available under this member's active package." })] }), /* @__PURE__ */ jsxs("span", { children: [
							serviceQuery ? `${visibleServices.length} of ${services.length}` : services.length,
							" service",
							services.length === 1 ? "" : "s"
						] })]
					}), services.length ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("label", {
						className: "eligible-services-search",
						children: [
							/* @__PURE__ */ jsx(Search$1, { size: 18 }),
							/* @__PURE__ */ jsx("input", {
								type: "search",
								value: serviceQuery,
								onChange: (event) => setServiceQuery(event.target.value),
								placeholder: "Search by service name, code or type",
								"aria-label": "Search eligible services"
							}),
							serviceQuery && /* @__PURE__ */ jsx("button", {
								"aria-label": "Clear service search",
								onClick: () => setServiceQuery(""),
								children: "×"
							})
						]
					}), visibleServices.length ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("div", {
						className: "eligible-services-columns",
						"aria-hidden": "true",
						children: [
							/* @__PURE__ */ jsx("span", { children: "Service" }),
							/* @__PURE__ */ jsx("span", { children: "Coverage" }),
							/* @__PURE__ */ jsx("span", { children: "Copayment" }),
							/* @__PURE__ */ jsx("span", { children: "Quantity limit" }),
							/* @__PURE__ */ jsx("span", { children: "Amount limit" }),
							/* @__PURE__ */ jsx("span", { children: "Authorization" })
						]
					}), /* @__PURE__ */ jsx("div", {
						className: "eligible-services-scroll",
						tabIndex: 0,
						"aria-label": "Eligible services list",
						children: /* @__PURE__ */ jsx("div", {
							className: "eligible-services-list",
							children: visibleServices.map((service) => /* @__PURE__ */ jsxs("article", { children: [/* @__PURE__ */ jsxs("div", {
								className: "eligible-service-main",
								children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", { children: service.service_name }), /* @__PURE__ */ jsx("span", { children: service.service_code })] }), /* @__PURE__ */ jsx("p", { children: service.description || service.service_type })]
							}), /* @__PURE__ */ jsxs("dl", { children: [
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Coverage" }), /* @__PURE__ */ jsxs("dd", { children: [service.coverage_percentage, "%"] })] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Copayment" }), /* @__PURE__ */ jsx("dd", { children: service.copayment_amount.toLocaleString("en-UG") })] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Quantity limit" }), /* @__PURE__ */ jsx("dd", { children: service.quantity_limit ?? "Unlimited" })] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Amount limit" }), /* @__PURE__ */ jsx("dd", { children: service.amount_limit != null ? service.amount_limit.toLocaleString("en-UG") : "Unlimited" })] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Authorization" }), /* @__PURE__ */ jsx("dd", { children: service.requires_authorization ? "Required" : "Not required" })] })
							] })] }, service.policy_service_id))
						})
					})] }) : /* @__PURE__ */ jsx("div", {
						className: "eligible-services-empty",
						children: /* @__PURE__ */ jsxs("p", { children: [
							"No eligible services match “",
							serviceQuery,
							"”."
						] })
					})] }) : /* @__PURE__ */ jsx("div", {
						className: "eligible-services-empty",
						children: /* @__PURE__ */ jsx("p", { children: "No services are currently available. A waiting period may still apply, or the active package has no configured services." })
					})]
				}) }),
				tab === "Utilization" && /* @__PURE__ */ jsxs("div", {
					className: "utilization-workspace",
					children: [encounter ? /* @__PURE__ */ jsxs(Fragment, { children: [
						/* @__PURE__ */ jsx("section", {
							className: "member-portal-card utilization-encounter-card",
							children: /* @__PURE__ */ jsxs("div", { children: [
								/* @__PURE__ */ jsxs("h2", { children: ["Encounter ", encounter.encounter_number] }),
								/* @__PURE__ */ jsx("span", {
									className: `utilization-status ${encounter.status.toLowerCase()}`,
									children: encounter.status.replace("_", " ")
								}),
								/* @__PURE__ */ jsxs("p", { children: [
									new Date(encounter.encounter_date).toLocaleDateString("en-UG", { dateStyle: "medium" }),
									" · ",
									encounter.encounter_type.toLowerCase().replace(/^./, (value) => value.toUpperCase()),
									" · ",
									encounter.provider_name
								] })
							] })
						}),
						/* @__PURE__ */ jsxs("section", {
							className: "member-portal-card utilization-services-card",
							children: [
								/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", { children: "Services provided" }), /* @__PURE__ */ jsx("p", { children: "Record each service delivered during this encounter." })] }), encounter.status === "IN_PROGRESS" && /* @__PURE__ */ jsx("button", {
									className: "member-portal-primary",
									onClick: () => {
										setUtilizationError("");
										setAddingService(true);
									},
									children: "+ Add service"
								})] }),
								/* @__PURE__ */ jsxs("div", {
									className: "utilization-table-scroll",
									children: [/* @__PURE__ */ jsxs("table", { children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
										/* @__PURE__ */ jsx("th", { children: "Service" }),
										/* @__PURE__ */ jsx("th", { children: "Qty" }),
										/* @__PURE__ */ jsx("th", { children: "Eligibility" }),
										/* @__PURE__ */ jsx("th", { children: "Unit amount" }),
										/* @__PURE__ */ jsx("th", { children: "Covered" }),
										/* @__PURE__ */ jsx("th", { children: "Member pays" })
									] }) }), /* @__PURE__ */ jsx("tbody", { children: utilizations.map((item) => /* @__PURE__ */ jsxs("tr", { children: [
										/* @__PURE__ */ jsxs("td", { children: [/* @__PURE__ */ jsx("strong", { children: item.service_name }), /* @__PURE__ */ jsxs("small", { children: [
											item.service_code,
											" · ",
											item.service_type
										] })] }),
										/* @__PURE__ */ jsx("td", { children: item.quantity }),
										/* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("span", { children: "Eligible" }) }),
										/* @__PURE__ */ jsxs("td", { children: ["UGX ", item.unit_amount.toLocaleString("en-UG")] }),
										/* @__PURE__ */ jsxs("td", { children: ["UGX ", item.covered_amount.toLocaleString("en-UG")] }),
										/* @__PURE__ */ jsxs("td", { children: ["UGX ", item.member_amount.toLocaleString("en-UG")] })
									] }, item.id)) })] }), !utilizations.length && /* @__PURE__ */ jsx("div", {
										className: "utilization-empty",
										children: "No services recorded yet."
									})]
								}),
								/* @__PURE__ */ jsxs("footer", { children: [
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("small", { children: "Services" }), /* @__PURE__ */ jsx("strong", { children: utilizations.length })] }),
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("small", { children: "Total amount" }), /* @__PURE__ */ jsxs("strong", { children: ["UGX ", utilizations.reduce((sum, item) => sum + item.total_amount, 0).toLocaleString("en-UG")] })] }),
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("small", { children: "Scheme covers" }), /* @__PURE__ */ jsxs("strong", { children: ["UGX ", utilizations.reduce((sum, item) => sum + item.covered_amount, 0).toLocaleString("en-UG")] })] }),
									/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("small", { children: "Member pays" }), /* @__PURE__ */ jsxs("strong", { children: ["UGX ", utilizations.reduce((sum, item) => sum + item.member_amount, 0).toLocaleString("en-UG")] })] })
								] })
							]
						}),
						encounter.status === "IN_PROGRESS" && /* @__PURE__ */ jsxs("section", {
							className: "member-portal-card utilization-actions",
							children: [
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", { children: "Encounter in progress" }), /* @__PURE__ */ jsx("p", { children: "Add all services delivered before completing this encounter." })] }),
								/* @__PURE__ */ jsx("button", {
									onClick: () => changeEncounterStatus("CANCELLED"),
									children: "Cancel encounter"
								}),
								/* @__PURE__ */ jsx("button", {
									className: "member-portal-primary",
									onClick: () => changeEncounterStatus("COMPLETED"),
									children: "Complete encounter"
								})
							]
						})
					] }) : /* @__PURE__ */ jsxs("section", {
						className: "member-portal-card member-empty-panel",
						children: [/* @__PURE__ */ jsx("h2", { children: "No encounter today" }), /* @__PURE__ */ jsx("p", { children: "This member's previous encounters are still available below." })]
					}), /* @__PURE__ */ jsxs("section", {
						className: "member-portal-card encounter-history-card",
						children: [/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", { children: "Encounter history" }), /* @__PURE__ */ jsx("p", { children: "Services received and total cost for each visit." })] }), /* @__PURE__ */ jsx("span", { children: encounterHistory.length })] }), encounterHistory.length ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("div", {
							className: "encounter-history-columns",
							children: [
								/* @__PURE__ */ jsx("span", { children: "Encounter date" }),
								/* @__PURE__ */ jsx("span", { children: "Services received" }),
								/* @__PURE__ */ jsx("span", { children: "Total cost" })
							]
						}), /* @__PURE__ */ jsx("div", {
							className: "encounter-history-list",
							children: encounterHistory.map(({ encounter: item, services: receivedServices }) => /* @__PURE__ */ jsxs("article", { children: [
								/* @__PURE__ */ jsx("strong", { children: new Date(item.encounter_date).toLocaleDateString("en-UG", { dateStyle: "medium" }) }),
								/* @__PURE__ */ jsx("div", { children: receivedServices.length ? receivedServices.map((service) => /* @__PURE__ */ jsxs("span", { children: [service.service_name, service.quantity !== 1 ? ` × ${service.quantity}` : ""] }, service.id)) : /* @__PURE__ */ jsx("span", { children: "No services recorded" }) }),
								/* @__PURE__ */ jsxs("strong", { children: ["UGX ", receivedServices.reduce((sum, service) => sum + service.total_amount, 0).toLocaleString("en-UG")] })
							] }, item.id))
						})] }) : /* @__PURE__ */ jsx("div", {
							className: "utilization-empty",
							children: "No encounters have been recorded for this member."
						})]
					})]
				}),
				tab === "Dependants" && /* @__PURE__ */ jsxs("section", {
					className: "member-portal-card",
					children: [/* @__PURE__ */ jsx("h2", { children: "Dependants" }), dependants.length ? /* @__PURE__ */ jsx("div", {
						className: "dependant-list",
						children: dependants.map((dependant) => /* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsx("span", { children: `${dependant.first_name[0]}${dependant.last_name[0]}` }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("strong", { children: [
								dependant.first_name,
								" ",
								dependant.last_name
							] }), /* @__PURE__ */ jsx("small", { children: dependant.number })] }),
							/* @__PURE__ */ jsx("b", { children: dependant.status })
						] }, dependant.id))
					}) : /* @__PURE__ */ jsx("p", {
						className: "member-empty-copy",
						children: "No dependants are linked to this member."
					})]
				})
			]
		})]
	});
}
//#endregion
//#region src/pages/AdminUsersPage.tsx
var systems = [{
	id: "cbhi",
	shortCode: "CB",
	name: "CBHI",
	description: "Community Health Insurance",
	navigation: [
		{
			label: "Dashboard",
			icon: Dashboard
		},
		{
			label: "Members",
			icon: UserMultiple
		},
		{
			label: "Groups",
			icon: Group
		},
		{
			label: "Administrative costs",
			icon: Folder
		},
		{
			label: "Schemes",
			icon: Plan
		},
		{
			label: "Services",
			icon: Hospital
		},
		{
			label: "Packages",
			section: "Policies",
			icon: Security
		}
	]
}];
var administrationNavigation = [
	{
		label: "Users",
		icon: UserMultiple
	},
	{
		label: "Roles & Privileges",
		icon: UserRole
	},
	{
		label: "System Config",
		icon: Settings,
		systemParent: true
	},
	{
		label: "Operations",
		icon: Code,
		systemChild: true
	},
	{
		label: "Audit Logs",
		icon: Edit,
		systemChild: true
	},
	{
		label: "Locations",
		icon: Location,
		systemChild: true
	},
	{
		label: "Security",
		icon: Security,
		systemChild: true
	},
	{
		label: "Integrations",
		icon: Dashboard,
		systemChild: true
	}
];
var sectionDescriptions = {
	Users: "Manage system users and their access",
	Members: "View enrolled CBHI members and registrations",
	Groups: "Manage community insurance groups",
	"Administrative costs": "Record monthly administrative spending",
	Organisations: "View participating CBHI organisations",
	Schemes: "Manage insurance schemes under participating organisations",
	Policies: "Create and manage scheme packages",
	Services: "Create services and manage provider costs",
	Locations: "Browse administrative locations",
	Operations: "Run authenticated CBHI transactions"
};
function AdminUsersPage({ currentUser, initialSection = "Dashboard", initialMemberNumber }) {
	const [dashboardToolbarTarget, setDashboardToolbarTarget] = useState(null);
	const [users, setUsers] = useState([]);
	const [loadingUsers, setLoadingUsers] = useState(true);
	const [usersError, setUsersError] = useState("");
	const [deletingUsers, setDeletingUsers] = useState(false);
	const [selected, setSelected] = useState([]);
	const [sectionQuery, setSectionQuery] = useState("");
	const [statusFilter, setStatusFilter] = useState("all");
	const [notice, setNotice] = useState("");
	const [creatingUser, setCreatingUser] = useState(false);
	const [editingUser, setEditingUser] = useState(false);
	const [detailTab, setDetailTab] = useState("Overview");
	const [requestedSection, setActiveSection] = useState(initialSection);
	const [memberNumber, setMemberNumber] = useState(initialMemberNumber ?? "");
	const [organisationTreeOpen, setOrganisationTreeOpen] = useState(false);
	const [schemeTreeOpen, setSchemeTreeOpen] = useState(false);
	const [systemConfigOpen, setSystemConfigOpen] = useState(false);
	const [resettingPassword, setResettingPassword] = useState(false);
	const [adminRailOpen, setAdminRailOpen] = useState(false);
	const [selectedSystemID, setSelectedSystemID] = useState(systems[0].id);
	const [systemMenuOpen, setSystemMenuOpen] = useState(true);
	const selectedSystem = systems.find((system) => system.id === selectedSystemID) ?? systems[0];
	const roles = currentUser?.roles?.length ? currentUser.roles : [];
	const canAdminister = isSchemeAdministrator(roles);
	const activeSection = canAccessSection(requestedSection, roles) ? requestedSection : "Dashboard";
	const canViewUsers = canAdminister;
	const canCreateUsers = canAdminister;
	const canUpdateUsers = canAdminister;
	const canDisableUsers = canAdminister;
	const canManageRoles = canAdminister;
	const accountName = currentUser?.username ?? "Authenticated user";
	const accountInitials = accountName.split(/[._\s-]+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "SA";
	const primaryRole = roles[0] ?? "No role assigned";
	function loadUsers() {
		if (!canViewUsers) return;
		setLoadingUsers(true);
		listUsers().then((records) => setUsers(records.map((user) => {
			const name = [
				user.first_name,
				user.middle_name,
				user.last_name
			].filter(Boolean).join(" ") || user.username;
			const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
			return {
				id: user.id,
				uuid: user.uuid,
				name,
				initials,
				username: user.username,
				email: user.email,
				role: user.roles?.length ? user.roles.join(", ") : "Not assigned",
				roles: user.roles ?? [],
				status: user.is_active && user.status.toLowerCase() === "active" ? "Active" : "Inactive",
				lastLogin: "Not recorded",
				organisationUnitID: user.organisation_unit_id,
				organisation: user.organisation_unit_name || "Not assigned",
				created: new Intl.DateTimeFormat("en-UG", {
					dateStyle: "medium",
					timeStyle: "short"
				}).format(new Date(user.created_at)),
				firstName: user.first_name ?? "",
				middleName: user.middle_name ?? "",
				lastName: user.last_name ?? "",
				phoneNumber: user.phone_number ?? "",
				gender: user.gender ?? "",
				rawStatus: user.status,
				isActive: user.is_active
			};
		}))).catch((cause) => setUsersError(cause.message)).finally(() => setLoadingUsers(false));
	}
	useEffect(() => {
		if (canViewUsers) loadUsers();
		else {
			setUsers([]);
			setSelected([]);
			setCreatingUser(false);
			setEditingUser(false);
			setLoadingUsers(false);
		}
	}, [canViewUsers]);
	const visibleUsers = useMemo(() => users.filter((user) => {
		return `${user.name} ${user.username} ${user.email} ${user.role}`.toLowerCase().includes(sectionQuery.toLowerCase()) && (statusFilter === "all" || user.status.toLowerCase() === statusFilter);
	}), [
		users,
		sectionQuery,
		statusFilter
	]);
	const selectedUsers = users.filter((user) => selected.includes(user.id));
	const selectedUser = selectedUsers.length === 1 ? selectedUsers[0] : null;
	const allVisibleSelected = visibleUsers.length > 0 && visibleUsers.every((user) => selected.includes(user.id));
	async function deleteSelectedUsers() {
		if (deletingUsers || !selectedUsers.length || !window.confirm(`Delete ${selectedUsers.length} selected user(s)? Records will be retained in the database.`)) return;
		setDeletingUsers(true);
		setUsersError("");
		setNotice("");
		try {
			const result = await deleteRecords("users", selectedUsers.map((user) => user.uuid));
			setSelected([]);
			setEditingUser(false);
			loadUsers();
			if (result.deleted) setNotice(`${result.deleted} user(s) deleted.`);
			if (result.errors.length) setUsersError(`${result.errors.length} deletion(s) failed: ${result.errors[0]}`);
		} finally {
			setDeletingUsers(false);
		}
	}
	function toggleUser(id, checked) {
		setSelected((current) => checked ? [...current, id] : current.filter((item) => item !== id));
		setDetailTab("Overview");
	}
	function toggleAll(checked) {
		const ids = visibleUsers.map((user) => user.id);
		setSelected((current) => checked ? [.../* @__PURE__ */ new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)));
	}
	function setSelectedStatus(status) {
		setUsers((current) => current.map((user) => selected.includes(user.id) ? {
			...user,
			status
		} : user));
		setNotice(`${selected.length} user${selected.length === 1 ? "" : "s"} ${status === "Active" ? "activated" : "disabled"}.`);
	}
	function action(message) {
		setNotice(message);
	}
	function openSection(section) {
		if (!canAccessSection(section, roles)) return;
		setMemberNumber("");
		setActiveSection(section);
		setSectionQuery("");
		if (window.location.pathname.startsWith("/members/")) window.history.pushState({}, "", "/dashboard");
	}
	return /* @__PURE__ */ jsx(AppLayout, {
		modals: /* @__PURE__ */ jsxs(Fragment, { children: [resettingPassword && /* @__PURE__ */ jsx(AccountPasswordModal, { onClose: () => setResettingPassword(false) }), canViewUsers ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(RegistrationModal, {
			layout: "user",
			open: creatingUser,
			onClose: () => setCreatingUser(false),
			size: "md",
			children: /* @__PURE__ */ jsx(UserCreatePanel, {
				createdBy: currentUser?.username ?? "portal",
				onClose: () => setCreatingUser(false),
				onCreated: () => {
					setCreatingUser(false);
					setNotice("User created successfully.");
					loadUsers();
				}
			})
		}), /* @__PURE__ */ jsx(RegistrationModal, {
			layout: "user",
			open: editingUser && Boolean(selectedUser),
			onClose: () => setEditingUser(false),
			size: "md",
			children: selectedUser && /* @__PURE__ */ jsx(UserEditPanel, {
				user: selectedUser,
				updatedBy: currentUser?.username ?? "portal",
				onClose: () => setEditingUser(false),
				onUpdated: () => {
					setEditingUser(false);
					setNotice("User updated successfully.");
					loadUsers();
				}
			})
		})] }) : null] }),
		switcher: /* @__PURE__ */ jsxs("aside", {
			className: "system-switcher",
			"aria-label": "Systems",
			children: [
				/* @__PURE__ */ jsx("button", {
					className: "system-menu-toggle",
					"aria-label": systemMenuOpen ? "Hide system menu" : "Show system menu",
					title: systemMenuOpen ? "Hide system menu" : "Show system menu",
					"aria-expanded": systemMenuOpen,
					onClick: () => setSystemMenuOpen((open) => !open),
					children: systemMenuOpen ? "«" : "»"
				}),
				/* @__PURE__ */ jsx("nav", { children: systems.map((system) => /* @__PURE__ */ jsx("button", {
					className: selectedSystemID === system.id ? "active" : "",
					"aria-label": `Open ${system.name}`,
					title: system.description,
					onClick: () => {
						setSelectedSystemID(system.id);
						openSection("Members");
					},
					children: system.shortCode
				}, system.id)) }),
				/* @__PURE__ */ jsx("button", {
					className: "system-add",
					"aria-label": "Add another system",
					title: "Add another system",
					onClick: () => action("Additional systems can be configured here."),
					children: /* @__PURE__ */ jsx(Add, { size: 18 })
				})
			]
		}),
		sidebar: /* @__PURE__ */ jsxs("aside", {
			className: `admin-sidebar${systemMenuOpen ? "" : " collapsed"}`,
			children: [
				/* @__PURE__ */ jsx("div", {
					className: "admin-brand",
					children: /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("strong", { children: selectedSystem.name }), /* @__PURE__ */ jsx("small", { children: selectedSystem.description })] })
				}),
				/* @__PURE__ */ jsxs("nav", {
					className: "admin-nav",
					"aria-label": "Membership",
					children: [/* @__PURE__ */ jsx("small", {
						className: "rail-heading",
						children: "Membership"
					}), selectedSystem.navigation.filter((item) => canAccessSection(item.section ?? item.label, roles)).map((item) => {
						const Icon = item.icon;
						const targetSection = item.section ?? item.label;
						return /* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsxs("button", {
							className: targetSection === activeSection ? "active" : "",
							onClick: () => {
								if ([
									"Dashboard",
									"Members",
									"Groups",
									"Organisations",
									"Schemes",
									"Policies",
									"Services",
									"Administrative costs"
								].includes(targetSection)) openSection(targetSection);
								else action(`${item.label} is coming next.`);
							},
							children: [/* @__PURE__ */ jsx(Icon, { size: 17 }), item.label]
						}) }, item.label);
					})]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "admin-security",
					children: [/* @__PURE__ */ jsx(Security, { size: 19 }), /* @__PURE__ */ jsxs("span", { children: [/* @__PURE__ */ jsx("strong", { children: "Secure national system" }), /* @__PURE__ */ jsx("small", { children: "Authorised personnel only" })] })]
				})
			]
		}),
		topbar: /* @__PURE__ */ jsxs("header", {
			className: `admin-topbar${activeSection === "Dashboard" && !memberNumber ? " dashboard-topbar" : ""}`,
			children: [activeSection === "Dashboard" && !memberNumber && /* @__PURE__ */ jsx("div", {
				className: "dashboard-topbar-slot",
				ref: setDashboardToolbarTarget
			}), activeSection !== "Dashboard" && /* @__PURE__ */ jsx(Search, {
				id: "section-search\n          ",
				labelText: `Search ${activeSection === "Policies" ? "Packages" : activeSection === "Organisations" ? "Facilities" : activeSection}`,
				placeholder: `Search ${(activeSection === "Policies" ? "Packages" : activeSection === "Organisations" ? "Facilities" : activeSection).toLowerCase()}`,
				value: sectionQuery,
				onChange: (event) => setSectionQuery(event.target.value),
				size: "md"
			})]
		}),
		administration: /* @__PURE__ */ jsxs("aside", {
			className: `admin-utility-rail${adminRailOpen ? " expanded" : ""}`,
			children: [/* @__PURE__ */ jsx("button", {
				className: "utility-rail-toggle",
				"aria-label": adminRailOpen ? "Collapse administration rail" : "Expand administration rail",
				"aria-expanded": adminRailOpen,
				onClick: () => setAdminRailOpen((open) => !open),
				children: adminRailOpen ? "»" : "«"
			}), /* @__PURE__ */ jsxs("nav", {
				"aria-label": "System administration",
				children: [
					/* @__PURE__ */ jsxs("button", {
						className: "utility-rail-account",
						"aria-label": `${accountName}, ${primaryRole}. Account options`,
						title: `${accountName} · ${primaryRole}`,
						popoverTarget: "account-options",
						children: [/* @__PURE__ */ jsx("div", {
							className: "admin-avatar",
							"aria-hidden": "true",
							children: accountInitials
						}), /* @__PURE__ */ jsxs("div", {
							className: "utility-rail-account-details",
							hidden: !adminRailOpen,
							children: [/* @__PURE__ */ jsx("strong", { children: accountName }), /* @__PURE__ */ jsx("small", { children: primaryRole })]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						id: "account-options",
						popover: "auto",
						className: "account-popover",
						"aria-label": "Your account",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "account-popover-profile",
								children: [
									/* @__PURE__ */ jsx("div", {
										className: "admin-avatar",
										"aria-hidden": "true",
										children: accountInitials
									}),
									/* @__PURE__ */ jsx("strong", { children: accountName }),
									/* @__PURE__ */ jsx("small", { children: primaryRole })
								]
							}),
							/* @__PURE__ */ jsx("button", {
								onClick: () => {
									document.getElementById("account-options")?.hidePopover();
									setResettingPassword(true);
								},
								children: "Reset password"
							}),
							/* @__PURE__ */ jsx("button", {
								onClick: () => {
									localStorage.removeItem("cbhi_access_token");
									localStorage.removeItem("cbhi_user");
									sessionStorage.removeItem("cbhi_access_token");
									sessionStorage.removeItem("cbhi_user");
									window.location.assign("/");
								},
								children: "Sign out"
							})
						]
					}),
					/* @__PURE__ */ jsx("hr", {}),
					/* @__PURE__ */ jsx("small", { children: "Admin" }),
					administrationNavigation.slice(0, 2).filter(({ label }) => canAccessSection(label, roles)).map((item) => {
						const Icon = item.icon;
						const targetSection = item.section ?? item.label;
						return /* @__PURE__ */ jsxs("button", {
							className: targetSection === activeSection ? "active" : "",
							title: !adminRailOpen ? item.label : void 0,
							onClick: () => {
								if (targetSection === "Users") {
									setActiveSection("Users");
									setSectionQuery("");
								} else action(`${item.label} is coming next.`);
							},
							children: [/* @__PURE__ */ jsx(Icon, { size: 18 }), /* @__PURE__ */ jsx("span", { children: item.label })]
						}, item.label);
					}),
					/* @__PURE__ */ jsx("hr", {})
				]
			})]
		}),
		children: memberNumber ? /* @__PURE__ */ jsx(MemberDashboardPage, {
			memberNumber,
			createdBy: currentUser?.username ?? "portal",
			embedded: true,
			onBack: () => openSection("Members")
		}) : activeSection === "Dashboard" ? /* @__PURE__ */ jsx(DashboardPage, {
			toolbarTarget: dashboardToolbarTarget,
			canAdminister,
			accountName,
			onNavigate: openSection
		}, String(canAdminister)) : activeSection === "Administrative costs" ? /* @__PURE__ */ jsx(AdministrativeCosts, { searchQuery: sectionQuery }) : activeSection === "Services" ? /* @__PURE__ */ jsx(ProviderServices, { searchQuery: sectionQuery }) : activeSection === "Operations" ? /* @__PURE__ */ jsxs("div", {
			className: "admin-content operations-page-layout",
			children: [/* @__PURE__ */ jsx("section", {
				className: "users-pane",
				children: /* @__PURE__ */ jsx(OperationsConsole, {
					canAdminister,
					searchQuery: sectionQuery
				}, String(canAdminister))
			}), /* @__PURE__ */ jsx("aside", {
				className: "context-panel",
				children: /* @__PURE__ */ jsxs("div", {
					className: "context-empty",
					children: [
						/* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx(Code, { size: 35 }) }),
						/* @__PURE__ */ jsx("h2", { children: "Operations console" }),
						/* @__PURE__ */ jsx("p", { children: "Select an endpoint to prepare and execute an authenticated transaction." })
					]
				})
			})]
		}) : [
			"Members",
			"Groups",
			"Organisations",
			"Schemes",
			"Policies",
			"Locations"
		].includes(activeSection) ? /* @__PURE__ */ jsx(ResourceBrowser, {
			resource: activeSection,
			onOpenOperations: () => openSection("Operations"),
			onOpenMember: (selectedMemberNumber) => {
				setMemberNumber(selectedMemberNumber);
				setActiveSection("Members");
				window.history.pushState({}, "", `/members/${encodeURIComponent(selectedMemberNumber)}`);
			},
			createdBy: currentUser?.username ?? "portal",
			createdByID: currentUser?.user_id ?? 0,
			searchQuery: sectionQuery
		}) : /* @__PURE__ */ jsxs("div", {
			className: "admin-content",
			children: [/* @__PURE__ */ jsx("section", {
				className: "users-pane",
				children: !canViewUsers ? /* @__PURE__ */ jsxs("div", {
					className: "restricted-landing",
					children: [
						/* @__PURE__ */ jsx(Security, { size: 36 }),
						/* @__PURE__ */ jsx("p", {
							className: "eyebrow",
							children: "CBHI administration"
						}),
						/* @__PURE__ */ jsxs("h1", { children: ["Welcome, ", accountName] }),
						/* @__PURE__ */ jsxs("p", { children: [
							"Your ",
							primaryRole,
							" account is ready. The navigation only shows areas permitted for your assigned role. Contact a system administrator if you need additional access."
						] })
					]
				}) : /* @__PURE__ */ jsxs(Fragment, { children: [
					/* @__PURE__ */ jsxs(PageHeading, { children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h1", { children: "Users" }), /* @__PURE__ */ jsx("p", { children: sectionDescriptions.Users })] }), /* @__PURE__ */ jsxs("div", {
						className: "users-heading-actions",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "filter-control",
							children: [/* @__PURE__ */ jsx(Filter, { size: 16 }), /* @__PURE__ */ jsxs(Select, {
								id: "status-filter",
								labelText: "Status filter",
								hideLabel: true,
								value: statusFilter,
								onChange: (event) => setStatusFilter(event.target.value),
								size: "md",
								children: [
									/* @__PURE__ */ jsx(SelectItem, {
										value: "all",
										text: "Filter"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "active",
										text: "Active"
									}),
									/* @__PURE__ */ jsx(SelectItem, {
										value: "inactive",
										text: "Inactive"
									})
								]
							})]
						}), canCreateUsers && /* @__PURE__ */ jsx(Button, {
							className: "diagram-primary-action",
							kind: "primary",
							renderIcon: Add,
							size: "md",
							onClick: () => setCreatingUser(true),
							children: "Add user"
						})]
					})] }),
					notice && /* @__PURE__ */ jsx(InlineNotification, {
						className: "admin-notice",
						kind: "success",
						lowContrast: true,
						title: notice,
						onClose: () => setNotice("")
					}),
					usersError && /* @__PURE__ */ jsx(InlineNotification, {
						className: "admin-notice",
						kind: "error",
						lowContrast: true,
						title: "Could not load users",
						subtitle: usersError,
						onClose: () => setUsersError("")
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "selection-toolbar user-actions-bar",
						children: [/* @__PURE__ */ jsx(Checkbox, {
							id: "user-toolbar-select-all",
							labelText: allVisibleSelected ? "Unselect all" : "Select all",
							checked: allVisibleSelected,
							onChange: (_, data) => toggleAll(data.checked)
						}), selected.length > 0 && /* @__PURE__ */ jsxs(Fragment, { children: [
							/* @__PURE__ */ jsxs("strong", { children: [
								selected.length,
								" user",
								selected.length > 1 ? "s" : "",
								" selected"
							] }),
							selected.length === 1 && canUpdateUsers && /* @__PURE__ */ jsx(Button, {
								kind: "ghost",
								size: "sm",
								renderIcon: Edit,
								onClick: () => setEditingUser(true),
								children: "Edit"
							}),
							canDisableUsers && /* @__PURE__ */ jsx(Button, {
								kind: "ghost",
								size: "sm",
								renderIcon: selectedUsers.every((user) => user.status === "Inactive") ? Security : Locked,
								onClick: () => setSelectedStatus(selectedUsers.every((user) => user.status === "Inactive") ? "Active" : "Inactive"),
								children: selectedUsers.every((user) => user.status === "Inactive") ? "Activate" : "Disable"
							}),
							selected.length === 1 && canUpdateUsers && /* @__PURE__ */ jsx(Button, {
								kind: "ghost",
								size: "sm",
								renderIcon: Password,
								onClick: () => action(`Password reset instructions sent to ${selectedUser?.email}.`),
								children: "Reset password"
							}),
							selected.length === 1 && canManageRoles && /* @__PURE__ */ jsx(Button, {
								kind: "ghost",
								size: "sm",
								renderIcon: UserRole,
								onClick: () => setDetailTab("Roles"),
								children: "Manage roles"
							}),
							/* @__PURE__ */ jsx(Button, {
								kind: "danger--ghost",
								size: "sm",
								renderIcon: TrashCan,
								disabled: deletingUsers,
								onClick: () => void deleteSelectedUsers(),
								children: deletingUsers ? "Deleting…" : "Delete"
							}),
							/* @__PURE__ */ jsx("button", {
								className: "toolbar-close",
								"aria-label": "Clear selection",
								onClick: () => setSelected([]),
								children: "×"
							})
						] })]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "users-table-wrap",
						children: [
							/* @__PURE__ */ jsxs("table", {
								className: "users-table",
								children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
									/* @__PURE__ */ jsx("th", { "aria-label": "Row selection" }),
									/* @__PURE__ */ jsx("th", { children: "Full name" }),
									/* @__PURE__ */ jsx("th", { children: "Username" }),
									/* @__PURE__ */ jsx("th", { children: "Email" }),
									/* @__PURE__ */ jsx("th", { children: "Role" }),
									/* @__PURE__ */ jsx("th", { children: "Status" }),
									/* @__PURE__ */ jsx("th", { children: "Last login" }),
									/* @__PURE__ */ jsx("th", { children: "Actions" })
								] }) }), /* @__PURE__ */ jsx("tbody", { children: visibleUsers.map((user) => /* @__PURE__ */ jsxs("tr", {
									className: selected.includes(user.id) ? "selected" : "",
									onClick: () => toggleUser(user.id, !selected.includes(user.id)),
									children: [
										/* @__PURE__ */ jsx("td", {
											onClick: (event) => event.stopPropagation(),
											children: /* @__PURE__ */ jsx(Checkbox, {
												id: `user-${user.id}`,
												labelText: `Select ${user.name}`,
												hideLabel: true,
												checked: selected.includes(user.id),
												onChange: (_, data) => toggleUser(user.id, data.checked)
											})
										}),
										/* @__PURE__ */ jsx("td", { children: user.name }),
										/* @__PURE__ */ jsx("td", { children: user.username }),
										/* @__PURE__ */ jsx("td", { children: user.email }),
										/* @__PURE__ */ jsx("td", { children: user.role }),
										/* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("span", {
											className: `status ${user.status.toLowerCase()}`,
											children: user.status
										}) }),
										/* @__PURE__ */ jsx("td", { children: user.lastLogin }),
										/* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("button", {
											className: "row-menu",
											"aria-label": `Actions for ${user.name}`,
											onClick: (event) => {
												event.stopPropagation();
												setSelected([user.id]);
											},
											children: /* @__PURE__ */ jsx(OverflowMenuVertical, { size: 18 })
										}) })
									]
								}, user.id)) })]
							}),
							loadingUsers && /* @__PURE__ */ jsx("div", {
								className: "empty-table",
								children: "Loading users from the database…"
							}),
							!loadingUsers && visibleUsers.length === 0 && /* @__PURE__ */ jsx("div", {
								className: "empty-table",
								children: "No users match your search and filters."
							})
						]
					}),
					/* @__PURE__ */ jsxs("footer", {
						className: "table-footer",
						children: [/* @__PURE__ */ jsxs("span", { children: [
							"Showing 1 to ",
							visibleUsers.length,
							" of 1,248 users"
						] }), /* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsx("span", { children: "25 per page" }),
							/* @__PURE__ */ jsx("button", {
								disabled: true,
								children: /* @__PURE__ */ jsx(ArrowLeft, { size: 15 })
							}),
							/* @__PURE__ */ jsx("b", { children: "1" }),
							/* @__PURE__ */ jsx("button", { children: "2" }),
							/* @__PURE__ */ jsx("button", { children: "3" }),
							/* @__PURE__ */ jsx("span", { children: "…" }),
							/* @__PURE__ */ jsx("button", { children: "50" }),
							/* @__PURE__ */ jsx("button", { children: /* @__PURE__ */ jsx(ArrowRight, { size: 15 }) })
						] })]
					})
				] })
			}), /* @__PURE__ */ jsx("aside", {
				className: "context-panel",
				children: selectedUser ? /* @__PURE__ */ jsxs(Fragment, { children: [
					/* @__PURE__ */ jsxs("header", { children: [/* @__PURE__ */ jsx("h2", { children: selectedUser.name }), /* @__PURE__ */ jsx("button", {
						"aria-label": "Close details",
						onClick: () => setSelected([]),
						children: "×"
					})] }),
					/* @__PURE__ */ jsxs("div", {
						className: "user-summary",
						children: [/* @__PURE__ */ jsx("span", { children: selectedUser.initials }), /* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsx("strong", { children: selectedUser.name }),
							/* @__PURE__ */ jsx("small", {
								className: `status ${selectedUser.status.toLowerCase()}`,
								children: selectedUser.status
							}),
							/* @__PURE__ */ jsx("small", { children: selectedUser.role })
						] })]
					}),
					/* @__PURE__ */ jsx("div", {
						className: "detail-tabs",
						children: [
							"Overview",
							"Roles",
							"Activity",
							"Details"
						].map((tab) => /* @__PURE__ */ jsx("button", {
							className: detailTab === tab ? "active" : "",
							onClick: () => setDetailTab(tab),
							children: tab
						}, tab))
					}),
					detailTab === "Overview" && /* @__PURE__ */ jsxs("dl", {
						className: "user-details",
						children: [
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Email" }), /* @__PURE__ */ jsx("dd", { children: selectedUser.email })] }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Last login" }), /* @__PURE__ */ jsx("dd", { children: selectedUser.lastLogin })] }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Organisation" }), /* @__PURE__ */ jsx("dd", { children: selectedUser.organisation })] }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("dt", { children: "Account created" }), /* @__PURE__ */ jsx("dd", { children: selectedUser.created })] })
						]
					}),
					detailTab === "Roles" && /* @__PURE__ */ jsxs("div", {
						className: "detail-message",
						children: [
							/* @__PURE__ */ jsx(UserRole, { size: 24 }),
							/* @__PURE__ */ jsx("strong", { children: selectedUser.role }),
							/* @__PURE__ */ jsxs("p", { children: [
								"Primary role assigned through ",
								selectedUser.organisation,
								"."
							] })
						]
					}),
					detailTab === "Activity" && /* @__PURE__ */ jsxs("div", {
						className: "detail-message",
						children: [
							/* @__PURE__ */ jsx(Edit, { size: 24 }),
							/* @__PURE__ */ jsx("strong", { children: "Recent activity" }),
							/* @__PURE__ */ jsxs("p", { children: [
								"Last signed in on ",
								selectedUser.lastLogin,
								"."
							] })
						]
					}),
					detailTab === "Details" && /* @__PURE__ */ jsxs("div", {
						className: "detail-message",
						children: [
							/* @__PURE__ */ jsx(UserMultiple, { size: 24 }),
							/* @__PURE__ */ jsx("strong", { children: "Account details" }),
							/* @__PURE__ */ jsxs("p", { children: [
								"Username: ",
								selectedUser.username,
								/* @__PURE__ */ jsx("br", {}),
								"Status: ",
								selectedUser.status
							] })
						]
					}),
					canUpdateUsers && /* @__PURE__ */ jsx(Button, {
						kind: "tertiary",
						size: "sm",
						renderIcon: Edit,
						onClick: () => setEditingUser(true),
						children: "Edit user"
					})
				] }) : /* @__PURE__ */ jsxs("div", {
					className: "context-empty",
					children: [
						/* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx(UserMultiple, { size: 35 }) }),
						/* @__PURE__ */ jsx("h2", { children: selected.length > 1 ? `${selected.length} users selected` : "No user selected" }),
						/* @__PURE__ */ jsx("p", { children: selected.length > 1 ? "Choose an action from the toolbar." : "Select a user to view details and available actions." })
					]
				})
			})]
		})
	});
}
//#endregion
//#region tests/reports/dashboard.test.ts
var units$1 = [
	{
		id: 1,
		org_unit_name: "Uganda",
		hierarchy_level: 1,
		parent_id: null
	},
	{
		id: 2,
		org_unit_name: "Region A",
		hierarchy_level: 2,
		parent_id: 1
	},
	{
		id: 3,
		org_unit_name: "District A",
		hierarchy_level: 3,
		parent_id: 2
	},
	{
		id: 4,
		org_unit_name: "Facility A",
		hierarchy_level: 6,
		parent_id: 3
	},
	{
		id: 5,
		org_unit_name: "Region B",
		hierarchy_level: 2,
		parent_id: 1
	}
];
test("geographic scopes include descendants and exclude other regions", () => {
	assert.equal(belongsTo(4, 2, units$1), true);
	assert.equal(belongsTo(4, 3, units$1), true);
	assert.equal(belongsTo(4, 4, units$1), true);
	assert.equal(belongsTo(4, 5, units$1), false);
	assert.equal(belongsTo(99, 2, units$1), false);
});
test("invalid cyclic parent links terminate safely", () => {
	const cycle = [{
		...units$1[1],
		parent_id: 3
	}, {
		...units$1[2],
		parent_id: 2
	}];
	assert.equal(belongsTo(3, 1, cycle), false);
});
test("rates use summed numerators and denominators, including empty cohorts", () => {
	const row = (active, service_users) => ({
		unit_id: 4,
		registered: active + 5,
		enrolled: active,
		active,
		service_users,
		premiums: 100,
		service_costs: 20,
		cohort: 0,
		retained: 0,
		trend: []
	});
	const sum = summarize([row(10, 8), row(90, 9)]);
	assert.equal(percent(sum.users, sum.active), "17%");
	assert.equal(sum.registered, 110);
	assert.equal(sum.premiums, 200);
	assert.equal(sum.costs, 40);
	assert.equal(percent(0, 0), "—");
	assert.equal(percent(0, 10), "0%");
});
test("demographics combine scoped counts and keep age groups in order", () => {
	const row = (demographics) => ({
		unit_id: 4,
		registered: 3,
		enrolled: 0,
		active: 0,
		service_users: 0,
		premiums: 0,
		service_costs: 0,
		cohort: 0,
		retained: 0,
		trend: [],
		demographics
	});
	const metrics = [row([
		{
			dimension: "age",
			label: "50+",
			count: 1
		},
		{
			dimension: "age",
			label: "15–19",
			count: 2
		},
		{
			dimension: "gender",
			label: "Female",
			count: 3
		}
	]), row([{
		dimension: "age",
		label: "15–19",
		count: 1
	}, {
		dimension: "age",
		label: "Unknown",
		count: 2
	}])];
	assert.deepEqual(summarizeDemographics(metrics, "age"), [
		["15–19", 3],
		["50+", 1],
		["Unknown", 2]
	]);
	assert.deepEqual(summarizeDemographics(metrics, "gender"), [["Female", 3]]);
	assert.deepEqual(summarizeDemographics(metrics, "education"), []);
});
//#endregion
//#region tests/reports/premiumPayments.test.ts
var units = [
	{
		id: 1,
		org_unit_name: "Region",
		hierarchy_level: 2,
		parent_id: null
	},
	{
		id: 2,
		org_unit_name: "District",
		hierarchy_level: 3,
		parent_id: 1
	},
	{
		id: 3,
		org_unit_name: "Facility",
		hierarchy_level: 6,
		parent_id: 2
	}
];
var base = {
	invoice_id: 1,
	payment_id: 1,
	member_id: 1,
	member_number: "M1",
	age: 26,
	sex: "male",
	household_id: "SCH-000001",
	household_size: 2,
	household_payment: 100,
	premium_paid: 50,
	payment_status: "Paid",
	scheme: "Scheme",
	unit_id: 3,
	group_name: "Group",
	facility_name: "Facility",
	facility_type: "III",
	facility_category: "PNFP",
	bureau: "UCMB",
	date: "2026-02-02",
	cover_start: "2026-01-01",
	cover_end: "2026-03-31",
	cover_period: "QUARTERLY",
	payment_method: "CASH"
};
test("premium groups sum allocated amounts without multiplying household receipts", () => {
	const rows = preparePremiumRows([
		base,
		{
			...base,
			member_id: 2,
			sex: "female"
		},
		{
			...base,
			payment_id: 2,
			household_payment: 200,
			premium_paid: 100
		},
		{
			...base,
			member_id: 2,
			sex: "female",
			payment_id: 2,
			household_payment: 200,
			premium_paid: 100
		}
	], units, "1", "payments");
	assert.deepEqual(aggregatePremiumRows(rows, ["household_id"]), [[
		"SCH-000001",
		2,
		2,
		300
	]]);
	assert.deepEqual(aggregatePremiumRows(rows, ["sex", "payment_method"]), [[
		"M",
		"CASH",
		1,
		2,
		150
	], [
		"F",
		"CASH",
		1,
		2,
		150
	]]);
	assert.equal(rows[0].district, "District");
	assert.equal(rows[0].region, "Region");
});
test("premium filters retain unpaid rows only when requested and honor geography", () => {
	const rows = [base, {
		...base,
		payment_id: null,
		household_payment: 0,
		premium_paid: 0,
		payment_status: "Overdue"
	}];
	assert.equal(preparePremiumRows(rows, units, "", "payments").length, 1);
	assert.equal(preparePremiumRows(rows, units, "", "Overdue")[0].premium_paid, 0);
	assert.equal(preparePremiumRows(rows, units, "99", "").length, 0);
	assert.equal(preparePremiumRows(rows, units, "", "").length, 2);
});
test("premium formats preserve blanks, dates, cover periods, methods and zero amounts", () => {
	assert.equal(premiumValue("date", "2026-02-02"), "02-02-2026");
	assert.equal(premiumValue("age", null), "");
	assert.equal(premiumValue("premium_paid", 0), "0.00");
	assert.equal(premiumValue("cover_period", "SEMI_ANNUALLY"), "Semi-annual");
	assert.equal(premiumValue("payment_method", "MOBILE_MONEY"), "Mobile Money");
	assert.equal(premiumValue("payment_method", "VISA"), "VISA");
});
//#endregion
//#region tests/permissions.test.tsx
var h$1 = React.createElement;
test("only the scheme administrator role grants restricted resource access", () => {
	for (const roles of [
		[],
		["Member"],
		["Administrator"],
		["Scheme Administrator Assistant"]
	]) {
		assert.equal(isSchemeAdministrator(roles), false);
		for (const section of [
			"Schemes",
			"Policies",
			"Services",
			"Users",
			"Roles & Privileges"
		]) assert.equal(canAccessSection(section, roles), false);
		assert.equal(canAccessSection("Members", roles), true);
	}
	assert.equal(isSchemeAdministrator(["Member", " scheme administrator "]), true);
});
test("restricted initial pages fall back to the dashboard and hide navigation", () => {
	for (const initialSection of [
		"Schemes",
		"Policies",
		"Services",
		"Users"
	]) {
		const html = renderToStaticMarkup(h$1(AdminUsersPage, {
			currentUser: {
				user_id: 1,
				user_uuid: "test",
				username: "clerk",
				roles: ["Data Entry Clerk"]
			},
			initialSection
		}));
		assert.match(html, /aria-label="CBHI overview for clerk"/);
		for (const label of [
			"Schemes",
			"Packages",
			"Services",
			"Users",
			"Roles &amp; Privileges"
		]) assert.ok(!html.includes(`>${label}</`), label);
		assert.doesNotMatch(html, /Create scheme|Create package|Add user|Register scheme/);
	}
});
test("dashboard hides configuration cards and shortcuts from non-administrators", () => {
	const html = renderToStaticMarkup(h$1(DashboardPage, {
		accountName: "clerk",
		onNavigate: () => {},
		canAdminister: false
	}));
	assert.doesNotMatch(html, /View all schemes|Create scheme|Create package|>Packages<|>Schemes</);
	assert.doesNotMatch(html, /Register member|Create group|Quick actions/);
	const admin = renderToStaticMarkup(h$1(DashboardPage, {
		accountName: "admin",
		onNavigate: () => {},
		canAdminister: true
	}));
	assert.doesNotMatch(admin, /Create scheme|Create package|Quick actions/);
	assert.doesNotMatch(admin, /View packages|Enrollment by package|Reporting target achievement/);
});
test("operations catalog hides configuration endpoints while retaining enrollment", () => {
	const html = renderToStaticMarkup(h$1(OperationsConsole, {
		searchQuery: "",
		canAdminister: false
	}));
	assert.doesNotMatch(html, /List schemes|Create package|List users|Create user/);
	assert.match(html, /Enroll package member/);
	const admin = renderToStaticMarkup(h$1(OperationsConsole, {
		searchQuery: "",
		canAdminister: true
	}));
	assert.match(admin, /List schemes/);
	assert.match(admin, /List users/);
});
//#endregion
//#region tests/layout.test.tsx
var h = React.createElement;
test("application shell keeps navigation and content in a consistent order", () => {
	const html = renderToStaticMarkup(h(AppLayout, {
		switcher: "SWITCHER",
		sidebar: "SIDEBAR",
		topbar: "TOPBAR",
		administration: "ADMIN"
	}, "CONTENT"));
	assert.match(html, /class="admin-shell"/);
	assert.match(html, /class="admin-workspace"/);
	const order = [
		"SWITCHER",
		"SIDEBAR",
		"TOPBAR",
		"CONTENT",
		"ADMIN"
	].map((s) => html.indexOf(s));
	assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
test("registration sections preserve anchors and field names", () => {
	const html = renderToStaticMarkup(h(RegistrationForm, { className: "entity-registration-form" }, h(FormSection, {
		id: "cost",
		title: "Cost",
		icon: h("span", null, "icon")
	}, h("input", {
		name: "service_cost",
		defaultValue: "100"
	})), h(FormActions, null, h("button", { type: "submit" }, "Save"))));
	assert.match(html, /member-registration-form entity-registration-form/);
	assert.match(html, /id="cost"/);
	assert.match(html, /name="service_cost"/);
	assert.match(html, /member-form-actions/);
	assert.equal((html.match(/<form\b/g) || []).length, 1);
});
test("navigation links match sections and current selection", () => {
	const html = renderToStaticMarkup(h(FormNavigation, {
		steps: [["cost", "Cost"], ["dates", "Dates"]],
		activeSection: "dates",
		onSelect: () => {},
		label: "Service sections"
	}));
	assert.match(html, /href="#cost"/);
	assert.match(html, /class="active" href="#dates"/);
});
test("header disables closing while saving", () => {
	const html = renderToStaticMarkup(h(RegistrationHeader, {
		eyebrow: "Services",
		title: "Add service",
		description: "Details",
		busy: true,
		onClose: () => {}
	}));
	assert.match(html, /disabled/);
	assert.match(html, /member-form-header/);
});
test("list pages share existing CSS hooks", () => {
	const html = renderToStaticMarkup(h(ListPage, null, h(PageHeading, null, h("h1", null, "Services"))));
	assert.match(html, /resource-browser/);
	assert.match(html, /users-heading/);
});
test("dashboard overview renders remaining panels without removed sections or sample totals", () => {
	const html = renderToStaticMarkup(h(DashboardPage, {
		accountName: "reporter",
		onNavigate: () => {}
	}));
	assert.equal((html.match(/class="performance-stat tone-/g) || []).length, 7);
	assert.match(html, /Utilization ratio/);
	for (const title of [
		"Enrollment trend",
		"Member demographics",
		"Financial performance"
	]) assert.ok(html.includes(title), title);
	assert.match(html, /Loading demographics/);
	const primary = html.slice(html.indexOf("class=\"overview-primary\""), html.indexOf("class=\"overview-bottom\""));
	assert.ok(primary.includes("Enrollment trend") && primary.includes("Member demographics"));
	assert.ok(primary.indexOf("Member demographics") < primary.indexOf("Enrollment trend"));
	assert.doesNotMatch(html, /Enrollment status|overview-donut|conic-gradient|Enrollment by package|Reporting target achievement|Claims|Membership cascade|Quick actions|Utilization overview|Regional enrollment|District enrollment|Facility enrollment|This Month|This Quarter|This Year|<h2>Registered members/);
	assert.match(html, /class="overview-export" disabled/);
	assert.match(html, /aria-busy="true"/);
	for (const label of [
		"Current Month",
		"Current Quarter",
		"Current Year"
	]) assert.ok(html.includes(label), label);
	assert.doesNotMatch(html, /<strong>0<\/strong>/);
});
test("demographics render a vertical bar chart with breakdown controls and zero age buckets", () => {
	const html = renderToStaticMarkup(h(DemographicsChart, { metrics: [{
		unit_id: 1,
		registered: 2,
		enrolled: 0,
		active: 0,
		service_users: 0,
		premiums: 0,
		service_costs: 0,
		cohort: 0,
		retained: 0,
		trend: [],
		demographics: [{
			dimension: "age",
			label: "25–29",
			count: 2
		}]
	}] }));
	assert.match(html, /aria-label="Demographic breakdown"/);
	assert.match(html, /Age group/);
	assert.match(html, /Gender/);
	assert.match(html, /Education/);
	for (const band of [
		"0–4",
		"5–9",
		"10–14",
		"15–19",
		"20–24",
		"30–34",
		"35–39",
		"40–44",
		"45–49",
		"50+"
	]) assert.ok(html.includes(`${band}: 0`), band);
	assert.match(html, /25–29: 2/);
	assert.equal((html.match(/<rect /g) || []).length, 11);
	assert.doesNotMatch(html, /min-width|demographics-chart-scroll/);
});
test("financial comparison uses a shared scale and handles costs above premiums", () => {
	const html = renderToStaticMarkup(h(FinancialSummary, {
		premiums: 100,
		costs: 200,
		available: true
	}));
	assert.match(html, /width:50%/);
	assert.match(html, /width:100%/);
	assert.match(html, /UGX -100/);
	assert.match(html, /200% of premiums/);
	assert.match(html, /financial-total negative/);
	const zero = renderToStaticMarkup(h(FinancialSummary, {
		premiums: 0,
		costs: 0,
		available: true
	}));
	assert.doesNotMatch(zero, /NaN|Infinity/);
	assert.match(zero, /No premiums collected/);
	const pending = renderToStaticMarkup(h(FinancialSummary, {
		premiums: 0,
		costs: 0,
		available: false
	}));
	assert.doesNotMatch(pending, /UGX 0|financial-comparison/);
});
test("group counts are compact and accept total membership without gender data", () => {
	const html = renderToStaticMarkup(h(GroupMembershipFields, { id: "counts" }));
	assert.match(html, /group-membership-grid/);
	assert.doesNotMatch(html, /other_members/);
	const data = new FormData();
	data.set("total_members", "20");
	assert.deepEqual(readGroupMembershipCounts(data), {
		total_members: 20,
		male_members: null,
		female_members: null
	});
	data.set("male_members", "8");
	assert.throws(() => readGroupMembershipCounts(data), /both male and female/);
	data.set("female_members", "12");
	assert.equal(readGroupMembershipCounts(data).total_members, 20);
	data.set("total_members", "19");
	assert.throws(() => readGroupMembershipCounts(data), /add up/);
	data.set("male_members", "-1");
	assert.throws(() => readGroupMembershipCounts(data), /whole number/);
});
test("registration and edit forms include group membership fields", () => {
	const create = renderToStaticMarkup(h(GroupCreatePanel, {
		createdBy: "admin",
		onClose: () => {},
		onCreated: () => {}
	}));
	const edit = renderToStaticMarkup(h(GroupEditPanel, {
		group: {
			id: 1,
			group_number: "G1",
			group_name: "Group",
			group_type_id: 1,
			status: "active",
			is_current: true,
			total_members: 20
		},
		updatedBy: "admin",
		onClose: () => {},
		onUpdated: () => {}
	}));
	for (const html of [create, edit]) for (const key of [
		"total_members",
		"male_members",
		"female_members"
	]) assert.ok(html.includes(`name="${key}"`), key);
	assert.match(edit, /value="20"/);
});
test("administrative costs use Carbon controls and shared form sections", () => {
	const html = renderToStaticMarkup(h(AdministrativeCosts));
	for (const text of [
		"type=\"month\"",
		"name=\"month\"",
		"name=\"amount\"",
		"step=\"0.01\"",
		"Save costs",
		"Saved monthly costs",
		"member-form-section",
		"member-section-grid",
		"cds--form"
	]) assert.ok(html.includes(text), text);
});
test("administrative costs are reachable from the application navigation", () => {
	const html = renderToStaticMarkup(h(AdminUsersPage, {
		currentUser: null,
		initialSection: "Administrative costs"
	}));
	assert.match(html, /Administrative costs/);
	assert.match(html, /administrative-cost-month/);
});
//#endregion
export {};
