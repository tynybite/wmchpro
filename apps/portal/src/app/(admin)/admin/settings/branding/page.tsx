import { api, getServerToken } from "@/lib/api-client";
import { SettingsManager } from "../_components/SettingsManager";

export const metadata = {
  title: "Settings | WMCH Portal",
};

export default async function SettingsPage() {
  const token = await getServerToken();
  const res = await api.get<Record<string, any>>("/admin/settings", { token });

  const initialSettings = res.success && res.data ? res.data : {};

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-display font-bold text-foreground">Settings</h1>
        <p className="text-muted text-sm mt-1">
          Manage institution details, admissions, fees, and contact information
        </p>
      </div>

      <SettingsManager initialSettings={initialSettings} />
    </div>
  );
}
