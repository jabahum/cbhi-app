import { getJSON } from "./client";
import type { Location } from "../types/api";

export type LocationPage = { items: Location[]; page: number; page_size: number; total: number };

export function listLocationPage(page = 1, pageSize = 25, search = "") {
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (search) query.set("search", search);
  return getJSON<LocationPage>(`/api/v1/locations?${query}`);
}

/** Distinct countries from the location table, used for the Nationality options. */
export function listCountries() {
  return getJSON<string[]>("/api/v1/locations/countries");
}

let locationCache: Promise<Location[]> | null = null;

function parseCSVRow(row: string) {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < row.length; index += 1) {
    const character = row[index];
    if (character === '"') {
      if (quoted && row[index + 1] === '"') { field += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === "," && !quoted) {
      fields.push(field); field = "";
    } else field += character;
  }
  fields.push(field);
  return fields;
}

function parseLocationsCSV(csv: string): Location[] {
  const lines = csv.split(/\r?\n/);
  const headers = parseCSVRow(lines.shift() ?? "");
  const column = Object.fromEntries(headers.map((header, index) => [header.trim(), index]));
  const read = (values: string[], name: string) => values[column[name]]?.trim() ?? "";

  return lines.filter(Boolean).map((line) => {
    const values = parseCSVRow(line);
    const country = read(values, "country");
    return {
      id: Number(read(values, "id")),
      uuid: read(values, "uuid"),
      code: read(values, "code"),
      country: country.toUpperCase() === "UGANDA" ? "Uganda" : country,
      sub_region: read(values, "sub_region") || undefined,
      district: read(values, "district") || undefined,
      county: read(values, "county") || undefined,
      subcounty: read(values, "subcounty") || undefined,
      division: read(values, "division") || undefined,
      parish: read(values, "parish") || undefined,
      village: read(values, "village") || undefined,
    };
  });
}

export function listLocations() {
  if (!locationCache) {
    locationCache = fetch("/data/location.csv", { cache: "force-cache" })
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load location data (${response.status}).`);
        return response.text();
      })
      .then(parseLocationsCSV)
      .catch((error) => { locationCache = null; throw error; });
  }
  return locationCache;
}
