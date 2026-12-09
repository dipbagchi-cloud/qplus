"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Cable, MessageSquare, ShieldCheck, Sliders, Sparkles } from "lucide-react";
import { SettingsLayouts } from "@opal/layouts";
import { SvgSliders } from "@opal/icons";
import { useUser } from "@/providers/UserProvider";
import { VectorSettingsCraft } from "@/components/InnerPageVectors";
import { useAuthType } from "@/lib/hooks";
import { cn } from "@opal/utils";

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const pathname = usePathname();
  const { user } = useUser();
  const authType = useAuthType();

  const showPasswordSection = Boolean(user?.password_configured);
  const showTokensSection = authType !== null;
  const showAccountsAccessTab = showPasswordSection || showTokensSection;

  const tabs = [
    {
      label: "General",
      href: "/app/settings/general",
      icon: Sliders,
    },
    {
      label: "Chat Preferences",
      href: "/app/settings/chat-preferences",
      icon: MessageSquare,
    },
    ...(showAccountsAccessTab
      ? [
          {
            label: "Accounts & Access",
            href: "/app/settings/accounts-access",
            icon: ShieldCheck,
          },
        ]
      : []),
    {
      label: "Connectors",
      href: "/app/settings/connectors",
      icon: Cable,
    },
  ];

  const roleLabel = user?.role ? String(user.role).toUpperCase() : "MEMBER";

  return (
    <SettingsLayouts.Root width="lg">
      <SettingsLayouts.Header
        icon={SvgSliders}
        title="Settings"
        description="Configure your personal AI notebook defaults, security credentials, and synced workspace connectors."
      />

      <SettingsLayouts.Body>
        <div className="flex flex-col gap-6 pb-20">
          {/* Fluid Floating Pill Navigation */}
          <div className="sticky top-0 z-20 pt-2 pb-1 -mx-1 px-1 bg-background-tint-01/90 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-20 bg-background-neutral-00/90 backdrop-blur-xl border border-border-01 px-3 py-2 shadow-[0_12px_32px_-12px_rgba(10,10,10,0.16)]">
            <nav
              data-testid="settings-left-tab-navigation"
              aria-label="Settings sections"
              className="flex flex-wrap items-center gap-1"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const selected = pathname === tab.href;
                return (
                  <Link
                    key={tab.href}
                    href={tab.href as never}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      "relative inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                      selected
                        ? "text-white"
                        : "text-text-03 hover:text-text-05"
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="settings-floating-pill"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-full bg-[#343CED] shadow-xs"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                    <span className="relative z-10">{tab.label}</span>
                  </Link>
                );
              })}
            </nav>

            <Link
              href="/app"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1.5 text-[11px] font-bold hover:opacity-90 transition-opacity"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Return to Notebook</span>
            </Link>
          </div>
          </div>

          {/* Visual Status Infographic Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-16 border border-border-01 bg-background-neutral-00 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
                  Active Profile
                </span>
                <p className="text-sm font-semibold text-text-05 truncate mt-0.5">
                  {user?.email ?? "Workspace Member"}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#ECEEFF] text-[#343CED] dark:bg-[#23295E] dark:text-[#8E96FF] px-2.5 py-1 text-[10px] font-bold">
                {roleLabel}
              </span>
            </div>

            <div className="rounded-16 border border-border-01 bg-background-neutral-00 p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
                  Access Protection
                </span>
                <p className="text-sm font-semibold text-text-05 mt-0.5">
                  {showPasswordSection ? "Password + Session Auth" : "SSO / Federated Auth"}
                </p>
              </div>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20 shrink-0" />
            </div>

            <div className="rounded-16 border border-border-01 bg-background-neutral-00/85 backdrop-blur-md p-3.5 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
                  Studio Craft
                </span>
                <p className="text-sm font-semibold text-text-05 mt-0.5">
                  Themes, Sync &amp; Dials
                </p>
              </div>
              <VectorSettingsCraft className="h-14 w-24 shrink-0" />
            </div>
          </div>

          {/* Full-width Tab Content */}
          <div className="w-full flex flex-col">{children}</div>
        </div>
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
