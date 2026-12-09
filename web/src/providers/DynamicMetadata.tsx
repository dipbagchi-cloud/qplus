"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useSettings } from "@/lib/settings/hooks";

export default function DynamicMetadata() {
  const { appName, logoUrl } = useSettings();
  const pathname = usePathname();

  useEffect(() => {
    if (document.title !== appName) {
      document.title = appName;
    }
  }, [appName, pathname]);

  if (logoUrl) {
    return <link rel="icon" href={logoUrl} />;
  }

  return (
    <>
      <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2" />
      <link rel="alternate icon" href="/favicon.ico?v=2" />
      <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
    </>
  );
}
