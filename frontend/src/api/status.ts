import type { ApiStatus } from "../types/api";
import { getJSON } from "./client";

export function getApiStatus(): Promise<ApiStatus> {
  return getJSON<ApiStatus>("/api/v1/status");
}
