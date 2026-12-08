import GleanSubpageTemplate from "@/components/marketing/GleanSubpageTemplate";

export default function SecurityPage() {
  return (
    <GleanSubpageTemplate
      badge="Security & Governance"
      title="Enterprise-grade security and"
      accentWord="live permissions."
      heroImage="/images/portrait-engineering.jpg"
      heroCaption="Strict query-time ACL enforcement & zero leaks"
      heroMetric="100% ACL Enforced"
      calculatorWorkload="lookup"
      subtitle="Your data stays under your control. Every query, assistant response, and agent action strictly enforces source permissions, RBAC policies, and audit trails."
      metrics={[
        { value: "Real-Time", label: "Source ACL & group synchronization" },
        { value: "Encrypted", label: "Connector credentials & secrets" },
        { value: "RBAC", label: "Admin, Curator & Basic role tiers" },
      ]}
      tabsSectionTitle="Security Architecture"
      tabs={[
        {
          id: "acl",
          label: "Permission Inheritance",
          heading: "Every search and AI answer respects native document ACLs.",
          summary:
            "Background permission sync workers mirror user, group, and external ACL rules from your connected apps directly into the search index.",
          highlights: [
            "Document-level access control lists evaluated on every retrieval",
            "User Group & External Group synchronization",
            "Automatic pruning when source documents are deleted or restricted",
          ],
          codeOrPromptTitle: "Query-Time Enforcement",
          codeOrPromptBody:
            "Index Query Filter:\n  access_control_list IN user_effective_principals\nResult:\n  Unauthorized documents never enter the LLM prompt context.",
        },
        {
          id: "auth",
          label: "SSO, SCIM & RBAC",
          heading: "Enterprise identity and role-based access control.",
          summary:
            "Authenticate via Basic Auth, Google OAuth, OIDC, or SAML SSO, provision users with SCIM, and manage roles cleanly.",
          highlights: [
            "Admin, Curator, Global Curator, and Standard user roles",
            "Scoped Service Accounts & Personal Access Tokens (PATs)",
            "Optional anonymous mode controls & session management",
          ],
          codeOrPromptTitle: "Authentication & Provisioning",
          codeOrPromptBody:
            "Auth Providers: SAML / OIDC / Google OAuth / Basic\nProvisioning: SCIM user & group lifecycle sync\nTokens: Scoped PATs & Admin Service Accounts",
        },
        {
          id: "audit",
          label: "Governance & Limits",
          heading: "Spending limits, query auditing, and security hardening.",
          summary:
            "Administrators get complete operational control over LLM usage, query history logs, and deployment hardening.",
          highlights: [
            "Token rate limits per user, group, or globally",
            "Query history and usage analytics dashboards",
            "Self-hostable architecture keeping data in your own VPC",
          ],
          codeOrPromptTitle: "Admin Governance Controls",
          codeOrPromptBody:
            "Routes: /admin/security · /admin/users · /admin/groups\nControls: Token Rate Limits · Query Audit · Custom Hooks",
        },
      ]}
      features={[
        {
          tag: "Data Sovereignty",
          title: "Self-Hosted & VPC Ready",
          description:
            "Run the entire stack—Postgres, OpenSearch, Redis, MinIO, and Model Servers—inside your own infrastructure.",
        },
        {
          tag: "Credentials",
          title: "Protected Connector Secrets",
          description:
            "OAuth tokens and API credentials are stored securely and isolated per connector-credential pair.",
        },
        {
          tag: "Compliance",
          title: "Full Audit Trail",
          description:
            "Inspect indexing status, query history, and user permissions from a single Admin Console.",
        },
      ]}
      relatedLinks={[
        {
          label: "Platform Overview",
          href: "/platform",
          description: "Explore connectors, indexing, and Enterprise Context.",
        },
        {
          label: "Enterprise Search",
          href: "/search",
          description: "See how permission-aware hybrid search works.",
        },
        {
          label: "Sign In",
          href: "/auth/login",
          description: "Access your organization's workspace.",
        },
      ]}
    />
  );
}
