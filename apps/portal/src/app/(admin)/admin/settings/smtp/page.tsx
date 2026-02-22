import { api, getServerToken } from "@/lib/api-client";
import { SmtpSettingsManager } from "../_components/SmtpSettingsManager";

export const metadata = {
  title: "SMTP Settings | WMCH Portal",
};

export default async function SmtpSettingsPage() {
  const token = await getServerToken();
  const res = await api.get<Record<string, any>>("/admin/settings", { token });

  const initialSettings = res.success && res.data ? res.data : {};

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-display font-bold text-foreground">SMTP Settings</h1>
        <p className="text-muted text-sm mt-1">
          Configure external email provider settings for outgoing emails.
        </p>
      </div>

      <SmtpSettingsManager initialSettings={initialSettings} />
    </div>
  );
}
