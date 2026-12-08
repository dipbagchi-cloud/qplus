import GleanSubpageTemplate from "@/components/marketing/GleanSubpageTemplate";

export default function SolutionsPage() {
  return (
    <GleanSubpageTemplate
      badge="Enterprise Solutions"
      title="Work AI built for"
      accentWord="every team."
      heroImage="/images/portrait-ops.jpg"
      heroCaption="Department playbooks tuned for high Token Yield"
      heroMetric="44% Deflection"
      calculatorWorkload="balanced"
      subtitle="From engineering incident triage to sales deal prep and HR self-service, deploy grounded AI assistants tailored to how each department actually works."
      metrics={[
        { value: "4+ Teams", label: "Engineering, Sales, Support & People" },
        { value: "Hours Saved", label: "Weekly per knowledge worker" },
        { value: "1 Workspace", label: "Shared platform, scoped permissions" },
      ]}
      tabsSectionTitle="Department Playbooks"
      tabs={[
        {
          id: "eng",
          label: "Engineering",
          heading: "Accelerate code reviews, onboarding, and incident response.",
          summary:
            "Unify GitHub PRs, Jira issues, Linear tickets, Confluence RFCs, and Slack engineering channels in one search & agent layer.",
          highlights: [
            "Trace root causes across PR history and incident channels",
            "Onboard new engineers with an Architecture Q&A agent",
            "Surface API contracts and runbooks in seconds",
          ],
          codeOrPromptTitle: "Engineering Prompt",
          codeOrPromptBody:
            '"Summarize all open auth-related regressions from Jira and recent GitHub PRs merged this sprint."',
        },
        {
          id: "sales",
          label: "Sales & GTM",
          heading: "Prepare for every executive call with complete account context.",
          summary:
            "Combine Salesforce records, call transcripts, product release notes, and security docs into instant deal briefs.",
          highlights: [
            "Generate pre-call customer briefs in one prompt",
            "Answer complex technical & security RFP questions accurately",
            "Identify internal product experts for prospect objections",
          ],
          codeOrPromptTitle: "Sales Prompt",
          codeOrPromptBody:
            '"Draft an executive renewal brief for Acme Corp highlighting open support tickets and Q4 roadmap items."',
        },
        {
          id: "support",
          label: "Support & Ops",
          heading: "Deflect repetitive tickets and solve escalations faster.",
          summary:
            "Give support engineers and internal helpdesks immediate access to verified fixes, release notes, and HR/IT policies.",
          highlights: [
            "Link customer symptoms directly to known engineering bugs",
            "Draft grounded responses citing internal KB articles",
            "Power 24/7 internal IT and People Ops self-service",
          ],
          codeOrPromptTitle: "Support Prompt",
          codeOrPromptBody:
            '"Find the resolution steps for SAML redirect loops reported in enterprise deployments."',
        },
      ]}
      features={[
        {
          tag: "Product & Design",
          title: "Synthesize Customer Voice",
          description:
            "Aggregate feedback from support tickets, call transcripts, and specs to prioritize high-impact roadmap bets.",
        },
        {
          tag: "Security & IT",
          title: "Automate Access Reviews",
          description:
            "Audit connectors, group memberships, and service accounts from one centralized Admin Console.",
        },
        {
          tag: "Leadership",
          title: "Cross-Org Visibility",
          description:
            "Generate weekly status syntheses across teams without chasing spreadsheets or slide decks.",
        },
      ]}
      relatedLinks={[
        {
          label: "AI Agents",
          href: "/agents-overview",
          description: "Build custom agents for any department workflow.",
        },
        {
          label: "Enterprise Search",
          href: "/search",
          description: "Instant search across your team's connected tools.",
        },
        {
          label: "Security & Governance",
          href: "/security",
          description: "Learn how permissions stay enforced across teams.",
        },
      ]}
    />
  );
}
