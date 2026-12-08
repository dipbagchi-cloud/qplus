import { useSettings } from "@/lib/settings/hooks";
import { APP_SLOGAN } from "@/lib/constants";

export function useCustomFooterContent(): string {
  const settings = useSettings();
  return (
    settings.enterprise?.custom_lower_disclaimer_content ||
    `${settings.appName} ${settings.version ?? "dev"} · ${APP_SLOGAN}`
  );
}
