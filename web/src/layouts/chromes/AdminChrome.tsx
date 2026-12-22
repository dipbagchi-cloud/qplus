"use client";

import Link from "next/link";
import { motion } from "motion/react";
import AdminSidebar from "@/sections/sidebar/AdminSidebar";
import AdminControlHub from "@/sections/admin/AdminControlHub";
import WorkspaceThemeSwitcher from "@/components/WorkspaceThemeSwitcher";
import { useUser } from "@/providers/UserProvider";
import { usePathname } from "next/navigation";
import { useSettings } from "@/lib/settings/hooks";
import { ApplicationStatus } from "@/lib/settings/types";
import { Button, Text } from "@opal/components";
import { markdown } from "@opal/utils";
import useScreenSize from "@/hooks/useScreenSize";
import { SvgArrowLeft, SvgSidebar, SvgSimpleLoader } from "@opal/icons";
import { RootLayout, useSidebarState } from "@opal/layouts";
import { Section } from "@/layouts/general-layouts";
import { isVectorDbRequiredRoute } from "@/lib/admin-routes";
import LiteModeIndexingNotice from "@/sections/admin/LiteModeIndexingNotice";

export interface AdminChromeProps {
  children: React.ReactNode;
}

export default function AdminChrome({ children }: AdminChromeProps) {
  const { setFolded } = useSidebarState();
  const { isMobile } = useScreenSize();
  const pathname = usePathname();
  const settings = useSettings();
  const { user } = useUser();
  const userInitial = (
    user?.personalization?.name?.trim()?.[0] ||
    user?.email?.trim()?.[0] ||
    "A"
  ).toUpperCase();

  // Certain admin panels have their own custom sidebar.
  // For those pages, we skip rendering the default `AdminSidebar` and let those individual pages render their own.
  const hasCustomSidebar = pathname.startsWith("/admin/connectors");

  // Lite mode (no vector DB): connector/indexing pages can't run, show a notice.
  const vectorDbEnabled = settings.vector_db_enabled !== false;
  let content = children;
  if (isVectorDbRequiredRoute(pathname)) {
    if (settings.isLoading) {
      content = (
        <Section padding={2}>
          <SvgSimpleLoader className="h-6 w-6" />
        </Section>
      );
    } else if (!vectorDbEnabled) {
      content = <LiteModeIndexingNotice />;
    }
  }

  return (
    <div data-admin-surface="true" className="h-full w-full">
      <RootLayout.Root>
      {settings.application_status === ApplicationStatus.PAYMENT_REMINDER && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 bg-status-warning-01 border border-status-warning-02 p-4 rounded-lg shadow-lg z-50 max-w-md text-center">
          <Text font="main-ui-body" color="text-05">
            {markdown(
              "**Warning:** Your trial ends in less than 5 days and no payment method has been added."
            )}
          </Text>
          <div className="mt-2">
            <Button width="full" href="/admin/billing">
              Update Billing Information
            </Button>
          </div>
        </div>
      )}

      {!hasCustomSidebar && <AdminSidebar />}

      <RootLayout.App data-main-container>
        <div className="relative isolate flex-1 flex flex-col min-h-0 overflow-hidden">
        <RootLayout.Header>
          <div className="w-full h-full px-2.5 sm:px-4 pt-2 pb-0.5">
            <div className="h-full w-full flex items-center justify-between px-4 sm:px-5 rounded-2xl bg-white/70 dark:bg-[#111727]/72 backdrop-blur-xl border border-white/60 dark:border-white/12 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.75)]">
            <div className="flex items-center gap-2.5">
              {isMobile && !hasCustomSidebar && (
                <Button
                  prominence="internal"
                  icon={SvgSidebar}
                  onClick={() => setFolded(false)}
                />
              )}
              <span className="inline-flex items-center gap-2 rounded-full border border-white/70 dark:border-white/15 bg-white/70 dark:bg-white/[0.08] backdrop-blur-md text-[#111827] dark:text-white px-3 py-1 text-xs font-semibold tracking-tight shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#4285F4] to-[#9B72CB]" />
                {settings.appName} Admin Console
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/app"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/70 dark:border-white/15 bg-white/70 dark:bg-white/[0.08] backdrop-blur-md hover:border-[#4285F4]/50 hover:text-[#1A73E8] px-3.5 py-1.5 text-xs font-semibold text-[#374151] dark:text-[#E5E7EB] transition-all shadow-2xs"
              >
                <SvgArrowLeft className="h-3.5 w-3.5" />
                <span>Exit Admin</span>
              </Link>
              <WorkspaceThemeSwitcher compact />
              <Link
                href="/app/settings/general"
                title={user?.email ?? "Admin Account"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#4285F4] to-[#9B72CB] text-white text-xs font-semibold ring-2 ring-white/60 dark:ring-white/15 hover:opacity-90 transition-opacity shadow-xs"
              >
                {userInitial}
              </Link>
            </div>
            </div>
          </div>
        </RootLayout.Header>
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden"
        >
          <motion.div
            animate={{ x: [0, 36, -18, 0], y: [0, 22, -12, 0], scale: [1, 1.08, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-24 right-[8%] h-[28rem] w-[28rem] rounded-full bg-[#4285F4]/20 dark:bg-[#4285F4]/24 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, -30, 18, 0], y: [0, -20, 14, 0] }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
            className="absolute bottom-[-8%] left-[14%] h-[24rem] w-[24rem] rounded-full bg-[#9B72CB]/18 dark:bg-[#9B72CB]/20 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, 20, -14, 0], y: [0, -16, 12, 0] }}
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-[38%] left-[42%] h-[20rem] w-[20rem] rounded-full bg-[#EC4899]/10 dark:bg-[#EC4899]/14 blur-3xl"
          />
        </div>
        <RootLayout.MainContent>
          <AdminControlHub />
          {content}
        </RootLayout.MainContent>
        </div>
      </RootLayout.App>
    </RootLayout.Root>
    </div>
  );
}
