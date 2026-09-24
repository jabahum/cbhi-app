import { ApiStatusCard } from "../components/common/ApiStatusCard";
import { useApiStatus } from "../hooks/useApiStatus";

export function DashboardPage() {
  const { api, error } = useApiStatus();

  return (
    <main>
      <section>
        <p className="eyebrow">Ministry of Health</p>
        <h1>Community-Based Health Insurance</h1>
        <p>The Docker development environment is ready.</p>
        <ApiStatusCard api={api} error={error} />
      </section>
    </main>
  );
}
