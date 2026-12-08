"use client";

import Logo from "@/refresh-components/Logo";
import { useSettings } from "@/lib/settings/hooks";

export default function OnyxInitializingLoader() {
  const { appName } = useSettings();

  return (
    <div className="mx-auto my-auto animate-pulse flex flex-col items-center">
      <Logo folded size={84} className="mx-auto mb-4" />
      <p className="text-lg text-text font-semibold">Initializing {appName}</p>
    </div>
  );
}
