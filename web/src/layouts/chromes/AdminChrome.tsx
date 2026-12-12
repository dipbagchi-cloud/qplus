"use client";

import { IconLoader, PageLoader } from "@opal/loaders";
import AdminSidebar from "@/sections/sidebar/AdminSidebar";
import type { Route } from "next";
import { useEffect, useState } from "react";
import { useSettings } from "@/lib/settings/hooks";
import { useAdminDocumentTitle } from "@/lib/app/hooks";
import {
  PendingRoute,
  useNavigation,
  usePathname,
  useRenderedPathname,
  useRouteRendering,
} from "@opal/navigation";
import { useUser } from "@/providers/UserProvider";
import { ApplicationStatus } from "@/lib/settings/types";
import { Button, Text } from "@opal/components";
import { markdown } from "@opal/utils";
import useScreenSize from "@/hooks/useScreenSize";
import { SvgSidebar } from "@opal/icons";
import { RootLayout, useSidebarState, Section } from "@opal/layouts";
import { isVectorDbRequiredRoute, matchAdminRoute } from "@/lib/admin-routes";
import {
  getFirstPermittedAdminRoute,
  hasAnyAdminPermission,
  hasPermission,
} from "@/lib/permissions/utils";
import LiteModeIndexingNotice from "@/sections/admin/LiteModeIndexingNotice";
import PlaygroundRestrictedPage from "@/sections/admin/PlaygroundRestrictedPage";
import { useRefreshPlaygroundTrial } from "@/lib/playground-trial/hooks";
import ChromeHeaderEnd from "@/layouts/chromes/ChromeHeaderEnd";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import AdminControlHub from "@/sections/admin/AdminControlHub";
import WorkspaceAppLauncher from "@/components/WorkspaceAppLauncher";
import WorkspaceThemeSwitcher from "@/components/WorkspaceThemeSwitcher";
import FloatingWorkspaceDock from "@/components/FloatingWorkspaceDock";
import { AdminTopBarSlotContext } from "@/layouts/chromes/AdminTopBarSlot";
import PlaygroundReadOnlyRegion from "@/sections/playground-trial/PlaygroundReadOnlyRegion";
import ReadOnlyExplainer from "@/sections/playground-trial/ReadOnlyExplainer";

export interface AdminChromeProps {
  children: React.ReactNode;
  // Server-fetched seed (AdminSSChrome) used until /api/me loads client-side.
  initialAdminCapabilities: string[];
}

export default function AdminChrome({
  children,
  initialAdminCapabilities,
}: AdminChromeProps) {
  const t = useTranslations("common");
  const { setFolded } = useSidebarState();
  const { isMobile } = useScreenSize();
  const pathname = usePathname();
  // The proxy serves the EE pages under /admin/… URLs, but a direct visit to
  // /ee/admin/… keeps that URL.
  const base = pathname.startsWith("/ee/admin") ? "/ee/admin" : "/admin";
  const routeRendering = useRouteRendering(base);
  const renderedPathname = useRenderedPathname(base);
  const { vectorDbEnabled, isLoading, application_status } = useSettings();
  useRefreshPlaygroundTrial();
    useAdminDocumentTitle();
  const navigation = useNavigation();
  const { adminCapabilities: liveAdminCapabilities, isUserLoading } = useUser();
  const [topBarSlot, setTopBarSlot] = useState<HTMLElement | null>(null);

  // Seed only in flight — otherwise logout would leave the page authorized by a stale seed.
  const adminCapabilities = isUserLoading
    ? initialAdminCapabilities
    : liveAdminCapabilities;

  // Match-only per-page gate: if this page is a known admin route the user lacks the
  // permission for (a group manager landing on a full-admin page), send them to their
  // first permitted admin page. Unlisted detail sub-pages are left to the backend gate.
  // The route table holds /admin/... paths; a direct /ee/admin/... visit is
  // the same page.
  const matched = matchAdminRoute(
    base === "/ee/admin" ? pathname.slice("/ee".length) : pathname
  );
  const denied =
    matched !== undefined &&
    !hasPermission(adminCapabilities, matched.requiredPermission);

  // The restriction belongs to the page on screen. While the next page
  // renders, the page being left keeps its own wrapper, so a navigation
  // that is canceled does not remount it and lose its state.
  const rendered = matchAdminRoute(
    base === "/ee/admin"
      ? renderedPathname.slice("/ee".length)
      : renderedPathname
  );

  useEffect(() => {
    if (!denied) return;
    // Some reach left → first permitted page; fully revoked → /app (else they'd bounce to an
    // admin page they still can't open).
    navigation.go(
      hasAnyAdminPermission(adminCapabilities)
        ? getFirstPermittedAdminRoute(adminCapabilities)
        : "/app",
      { replace: true }
    );
  }, [denied, navigation, adminCapabilities]);

  let content = children;
  if (!routeRendering && isVectorDbRequiredRoute(pathname)) {
    if (isLoading) {
      content = (
        <Section padding={8}>
          <IconLoader className="h-6 w-6" />
        </Section>
      );
    } else if (!vectorDbEnabled) {
      content = <LiteModeIndexingNotice />;
    }
  }

  if (denied) return null;

  return (
    <RootLayout.Root>
      {application_status === ApplicationStatus.PAYMENT_REMINDER && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 bg-status-warning-01 p-4 rounded-lg shadow-lg z-50 max-w-md text-center">
          <Text font="main-ui-body" color="text-05">
            {markdown(t("adminChrome.paymentReminder.text"))}
          </Text>
          <div className="mt-2">
            <Button width="full" {...navigation.linkTo("/admin/billing")}>
              {t("adminChrome.paymentReminder.billingButton.label")}
            </Button>
          </div>
        </div>
      )}

      <AdminSidebar />

      <RootLayout.App data-main-container data-qcore-atmosphere>
          <RootLayout.Header>
            <Section
              flexDirection="row"
              justifyContent="start"
              gap={1}
              width="auto"
              padding={[2, 4]}
            >
              {isMobile && (
                <>
                  <Button
                    prominence="internal"
                    icon={SvgSidebar}
                    aria-label={t("adminChrome.openSidebar.ariaLabel")}
                    onClick={() => setFolded(false)}
                  />
                  <div ref={setTopBarSlot} className="contents" />
                </>
              )}
              <div className="ms-auto flex items-center gap-2">
                <ChromeHeaderEnd />
                <WorkspaceThemeSwitcher compact />
                <WorkspaceAppLauncher />
              </div>
            </Section>
          </RootLayout.Header>
        {/* Q.core atmosphere: two slow, blurred color orbs behind the page. */}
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
        <AdminTopBarSlotContext.Provider value={isMobile ? topBarSlot : null}>
          <RootLayout.MainContent>
            <PendingRoute base={base} loader={<PageLoader />}>
              <AdminControlHub />
              <PlaygroundReadOnlyRegion>
                <PlaygroundRestrictedPage featureKey={rendered?.featureKey}>
                  {content}
                </PlaygroundRestrictedPage>
              </PlaygroundReadOnlyRegion>
            </PendingRoute>
          </RootLayout.MainContent>
        </AdminTopBarSlotContext.Provider>
        <ReadOnlyExplainer />
        <FloatingWorkspaceDock />
      </RootLayout.App>
    </RootLayout.Root>
  );
}
