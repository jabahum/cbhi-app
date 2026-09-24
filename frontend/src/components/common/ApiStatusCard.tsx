import type { ApiStatus } from "../../types/api";

type Props = {
  api: ApiStatus | null;
  error: string | null;
};

export function ApiStatusCard({ api, error }: Props) {
  return (
    <div className={`status ${error ? "error" : ""}`}>
      <span />
      {error
        ? `Backend unavailable: ${error}`
        : api
          ? `${api.application}: ${api.status}`
          : "Connecting to the backend…"}
    </div>
  );
}
