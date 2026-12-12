"use client";

import { NavLink } from "@opal/navigation";
import { useTranslations } from "next-intl";
import { SvgOnyxLogo, SvgOnyxLogoTyped } from "@opal/logos";
import { SvgArrowLeft, SvgCheckCircle } from "@opal/icons";
import { useSettings } from "@/lib/settings/hooks";

const AUTH_HIGHLIGHTS = [
  "Hybrid Enterprise Search",
  "Permission-Aware Citations",
  "Multi-Model AI Assistant",
  "Autonomous Team Agents",
];

export default function AuthFlowContainer({
  children,
  authState,
  footerContent,
}: {
  children: React.ReactNode;
  authState?: "signup" | "login" | "join";
  footerContent?: React.ReactNode;
}) {
  const t = useTranslations("auth.flowContainer");
  const { appName, logoUrl } = useSettings();
  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#F6F3EB] text-[#0A0A0A] flex flex-col">
      {/* Subtle Glean Electric Blue & Volt Lime ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -right-24 h-[420px] w-[420px] rounded-full bg-[#343CED]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 -left-20 h-80 w-80 rounded-full bg-[#D8FD49]/30 blur-3xl"
      />

      {/* Top minimal bar linking back to Home / Subpages */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-5 flex items-center justify-between">
        <NavLink href="/" className="focus:outline-none">
          <SvgOnyxLogoTyped size={30} variant="light" />
        </NavLink>
        <NavLink
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#CFC9B8] bg-white hover:bg-[#EFEBE0] px-4 py-1.5 text-xs font-semibold text-[#0A0A0A] transition-colors"
        >
          <SvgArrowLeft size={13} className="stroke-current" />
          <span>Back to Home</span>
        </NavLink>
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Glean-style Work AI Column */}
          <div className="hidden lg:flex lg:col-span-6 flex-col gap-6 pr-4">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
              Work AI Platform
            </span>

            <div className="flex flex-col gap-3">
              <h1 className="text-4xl font-bold tracking-tight text-[#0A0A0A] leading-[1.1]">
                Work AI that{" "}
                <span className="text-[#343CED]">connects</span> all your
                company knowledge.
              </h1>
              <p className="text-base text-[#4A4945] leading-relaxed max-w-md">
                Search across every workplace app, collaborate with a grounded
                AI assistant, and automate workflows with native source
                permissions.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-1 max-w-md">
              {AUTH_HIGHLIGHTS.map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D8FD49] text-[#0A0A0A]">
                    <SvgCheckCircle size={13} className="stroke-current" />
                  </span>
                  <span className="text-sm font-medium text-[#242422]">
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Auth Card Column */}
          <div className="lg:col-span-6 flex flex-col items-center w-full">
            <div className="w-full max-w-md flex items-start flex-col bg-white border border-[#E4E0D5] rounded-20 shadow-[0_24px_55px_-18px_rgba(10,10,10,0.12)] p-7 sm:p-8">
              <div className="flex items-center justify-between w-full">
                {logoUrl ? (
                  <div
                    className="aspect-square rounded-full overflow-hidden relative"
                    style={{ height: 44 }}
                  >
                    <img
                      alt={t("logo.alt")}
                      src={logoUrl}
                      className="object-cover object-center w-full h-full"
                    />
                  </div>
                ) : (
                  <SvgOnyxLogo size={44} variant="light" />
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-[#343CED] bg-[#ECEEFF] px-3 py-1 rounded-full">
                  {authState === "signup" ? "Create Account" : "Workspace Login"}
                </span>
              </div>
              <div className="w-full mt-5">{children}</div>
            </div>

            {authState === "login" && (
              <div className="text-sm mt-5 text-center w-full text-[#5C5A54] mx-auto">
                {footerContent ?? (
                  <>
                    {t("signupPrompt.text", { appName })}{" "}
                    <NavLink
                      href="/auth/signup"
                      className="text-[#343CED] font-semibold hover:underline transition-colors duration-200"
                    >
                      {t("createAccountLink.label")}
                    </NavLink>
                  </>
                )}
              </div>
            )}
            {authState === "signup" && (
              <div className="text-sm mt-5 text-center w-full text-[#5C5A54] mx-auto">
                {t("signinPrompt.text")}{" "}
                <NavLink
                  href="/auth/login?autoRedirectToSignup=false"
                  className="text-[#343CED] font-semibold hover:underline transition-colors duration-200"
                >
                  {t("signInLink.label")}
                </NavLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
