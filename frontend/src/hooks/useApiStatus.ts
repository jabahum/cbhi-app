import { useEffect, useState } from "react";
import { getApiStatus } from "../api/status";
import type { ApiStatus } from "../types/api";
import { errorMessage } from "../utils/errors";

export function useApiStatus() {
  const [api, setApi] = useState<ApiStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getApiStatus().then(setApi).catch((reason: unknown) => setError(errorMessage(reason)));
  }, []);

  return { api, error };
}
