"use client";

import Link from "next/link";
import { motion } from "motion/react";
import AdminSidebar from "@/sections/sidebar/AdminSidebar";
import AdminControlHub from "@/sections/admin/AdminControlHub";
import WorkspaceAppLauncher from "@/components/WorkspaceAppLauncher";
import WorkspaceThemeSwitcher from "@/components/WorkspaceThemeSwitcher";
import FloatingWorkspaceDock from "@/components/FloatingWorkspaceDock";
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
            <div className="h-full w-full flex items-center justify-between px-4 sm:px-5 rounded-16 bg-background-neutral-00/78 backdrop-blur-xl border border-border-01/85 shadow-[0_10px_28px_-14px_rgba(10,10,10,0.14)]">
            <div className="flex items-center gap-2.5">
              {isMobile && !hasCustomSidebar && (
                <Button
                  prominence="internal"
                  icon={SvgSidebar}
                  onClick={() => setFolded(false)}
                />
              )}
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E6E3DA] dark:border-border-01 bg-[#F5F3EC] dark:bg-background-tint-01 text-[#141414] dark:text-text-05 px-3 py-1 text-xs font-semibold tracking-tight">
                <span className="h-2 w-2 rounded-full bg-[#343CED] dark:bg-[#8B94FF]" />
                {settings.appName} Admin
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="hidden sm:inline-flex items-center rounded-full border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6] dark:bg-background-tint-01 hover:bg-[#EFECE3] dark:hover:bg-background-tint-02 px-3.5 py-1.5 text-xs font-semibold text-text-04 transition-colors"
              >
                Home
              </Link>
              <Button
                href="/app"
                prominence="secondary"
                size="sm"
                icon={SvgArrowLeft}
              >
                Back to Main App
              </Button>
              <WorkspaceThemeSwitcher compact />
              <WorkspaceAppLauncher />
              <Link
                href="/app/settings/general"
                title={user?.email ?? "Admin Account"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#141414] dark:bg-[#343CED] text-white text-xs font-semibold ring-2 ring-[#343CED]/25 hover:opacity-90 transition-opacity"
              >
                {userInitial}
              </Link>
            </div>
            </div>
          </div>
        </RootLayout.Header>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
        >
          <motion.div
            animate={{ x: [0, 30, -15, 0], y: [0, 20, -10, 0], scale: [1, 1.08, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-24 right-[10%] h-96 w-96 rounded-full bg-[#343CED]/12 dark:bg-[#4850F2]/18 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, -28, 16, 0], y: [0, -18, 12, 0] }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
            className="absolute bottom-[-10%] left-[12%] h-80 w-80 rounded-full bg-[#6D28D9]/8 dark:bg-[#6D28D9]/12 blur-3xl"
          />
        </div>
        <RootLayout.MainContent>
          <AdminControlHub />
          {content}
        </RootLayout.MainContent>
        </div>
        <FloatingWorkspaceDock />
      </RootLayout.App>
    </RootLayout.Root>
  );
}
