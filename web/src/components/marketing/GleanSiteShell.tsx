"use client";

import React, { createContext, useContext, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useScroll, useSpring } from "motion/react";
import { SvgOnyxLogoTyped } from "@opal/logos";
import { SvgArrowRight, SvgMenu, SvgX } from "@opal/icons";
import { useSettings } from "@/lib/settings/hooks";
import { useUser } from "@/providers/UserProvider";
import { UserRole } from "@/lib/types";
import { cn } from "@opal/utils";

const MarketingScrollContext =
  createContext<React.RefObject<HTMLDivElement | null> | null>(null);

export function useMarketingScrollContainer() {
  return useContext(MarketingScrollContext);
}

export const GLEAN_NAV_LINKS = [
  { href: "/platform", label: "Platform" },
  { href: "/search", label: "Search" },
  { href: "/assistant", label: "Assistant" },
  { href: "/agents-overview", label: "Agents" },
  { href: "/ai-token-economics", label: "Token Economics" },
  { href: "/solutions", label: "Solutions" },
  { href: "/security", label: "Security" },
] as const;

export default function GleanSiteShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const settings = useSettings();
  const { user } = useUser();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({ container: scrollContainerRef });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const isAuthenticated = Boolean(
    user && user.is_active && !user.is_anonymous_user
  );
  const isAdmin = user?.role === UserRole.ADMIN;

  return (
    <MarketingScrollContext.Provider value={scrollContainerRef}>
    <div
      ref={scrollContainerRef}
      className="h-full w-full overflow-y-auto bg-[#F6F3EB] text-[#0A0A0A] flex flex-col scroll-smooth"
    >
      {/* Top Glean-style Announcement Bar */}
      <div className="bg-[#0A0A0A] text-white px-4 py-2 text-xs sm:text-sm flex items-center justify-center gap-3 shrink-0">
        <span className="inline-flex items-center rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
          Work AI
        </span>
        <span className="text-white/90 truncate">
          {settings.appName}: Find, create, and automate anything with Enterprise
          Context.
        </span>
        <Link
          href="/platform"
          className="hidden sm:inline-flex items-center gap-1 font-semibold text-[#D8FD49] hover:underline shrink-0"
        >
          <span>Explore platform</span>
          <SvgArrowRight size={13} className="stroke-current" />
        </Link>
      </div>

      {/* Sticky Navigation Header */}
      <header className="sticky top-0 z-40 bg-[#F6F3EB]/92 backdrop-blur-md border-b border-[#E4E0D5] shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="flex items-center gap-2 shrink-0 focus:outline-none"
            >
              <SvgOnyxLogoTyped size={30} variant="light" />
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1"
            >
              {GLEAN_NAV_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[#ECEEFF] text-[#343CED] font-semibold"
                        : "text-[#242422] hover:bg-[#EFEBE0] hover:text-[#0A0A0A]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Auth / Workspace Actions */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <>
                {isAdmin && (
                  <Link
                    href="/admin/indexing/status"
                    className="px-4 py-2 rounded-full text-sm font-semibold text-[#242422] border border-[#CFC9B8] bg-white hover:bg-[#EFEBE0] transition-colors"
                  >
                    Admin Console
                  </Link>
                )}
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold bg-[#343CED] text-white hover:bg-[#272EB8] shadow-xs transition-colors"
                >
                  <span>Open Workspace</span>
                  <SvgArrowRight size={15} className="stroke-current" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="px-4 py-2 rounded-full text-sm font-semibold text-[#0A0A0A] hover:bg-[#EFEBE0] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/signup"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-semibold bg-[#343CED] text-white hover:bg-[#272EB8] shadow-xs transition-colors"
                >
                  <span>Get started</span>
                  <SvgArrowRight size={15} className="stroke-current" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center p-2 rounded-12 border border-[#E4E0D5] bg-white text-[#0A0A0A] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <SvgX size={20} className="stroke-current" />
            ) : (
              <SvgMenu size={20} className="stroke-current" />
            )}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4E0D5] bg-[#FAF9F5] px-4 py-4 flex flex-col gap-2">
            {GLEAN_NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "px-3 py-2.5 rounded-12 text-sm font-medium",
                  pathname === item.href
                    ? "bg-[#ECEEFF] text-[#343CED] font-semibold"
                    : "text-[#242422] hover:bg-[#EFEBE0]"
                )}
              >
                {item.label}
              </Link>
            ))}
            <div className="border-t border-[#E4E0D5] pt-3 mt-1 flex flex-col gap-2">
              {isAuthenticated ? (
                <Link
                  href="/app"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center px-4 py-2.5 rounded-full text-sm font-semibold bg-[#343CED] text-white"
                >
                  Open Workspace
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 rounded-full text-sm font-semibold border border-[#CFC9B8] bg-white text-[#0A0A0A]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/auth/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 rounded-full text-sm font-semibold bg-[#343CED] text-white"
                  >
                    Get started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
        <motion.div
          style={{ scaleX: smoothProgress }}
          className="h-[2.5px] w-full origin-left bg-gradient-to-r from-[#343CED] via-[#7B83FF] to-[#D8FD49]"
        />
      </header>

      {/* Page Body */}
      <main className="flex-1">{children}</main>

      {/* Glean-style Footer */}
      <footer className="bg-[#0A0A0A] text-white border-t border-white/10 shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-white/15">
            <div className="col-span-2 flex flex-col gap-4 pr-4">
              <Link href="/" className="inline-flex items-center w-fit focus:outline-none">
                <SvgOnyxLogoTyped size={28} variant="dark" />
              </Link>
              <p className="text-sm text-white/70 max-w-sm leading-relaxed">
                Work AI connected to all your company knowledge. Search across
                every app, collaborate with an AI assistant, and automate
                workflows safely.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1 text-xs font-bold">
                  Permission-Aware AI
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 text-white px-3 py-1 text-xs font-medium">
                  100+ Connectors
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-white/50">
                Product
              </span>
              <Link
                href="/platform"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Platform Overview
              </Link>
              <Link
                href="/search"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Enterprise Search
              </Link>
              <Link
                href="/assistant"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                AI Assistant
              </Link>
              <Link
                href="/agents-overview"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                AI Agents
              </Link>
              <Link
                href="/ai-token-economics"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Token Economics
              </Link>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-white/50">
                Solutions
              </span>
              <Link
                href="/solutions"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Engineering
              </Link>
              <Link
                href="/solutions"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Sales &amp; GTM
              </Link>
              <Link
                href="/solutions"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Customer Support
              </Link>
              <Link
                href="/security"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Security &amp; Governance
              </Link>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-white/50">
                Workspace
              </span>
              <Link
                href="/auth/login"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/auth/signup"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Create Account
              </Link>
              <Link
                href="/app"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Launch Workspace
              </Link>
              <Link
                href="/admin/indexing/status"
                className="text-sm text-white/80 hover:text-[#D8FD49] transition-colors"
              >
                Admin Console
              </Link>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
            <span>
              &copy; {new Date().getFullYear()} {settings.appName}. Work AI for
              the Enterprise.
            </span>
            <span>Enterprise Search · AI Assistant · Autonomous Agents</span>
          </div>
        </div>
      </footer>
    </div>
    </MarketingScrollContext.Provider>
  );
}
