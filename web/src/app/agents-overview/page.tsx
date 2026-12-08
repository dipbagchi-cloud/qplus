import GleanSubpageTemplate from "@/components/marketing/GleanSubpageTemplate";

export default function AgentsOverviewPage() {
  return (
    <GleanSubpageTemplate
      badge="Autonomous Agents"
      title="Build and orchestrate AI agents"
      accentWord="safely at scale."
      heroImage="/images/team-collab-hero.jpg"
      heroCaption="Bounded MCP tools & multi-step execution guardrails"
      heroMetric="-32% Agent Loops"
      calculatorWorkload="agentic"
      subtitle="Empower every team to create specialized assistants and tool-using agents connected to your knowledge base, MCP servers, and OpenAPI actions."
      metrics={[
        { value: "No-Code", label: "Visual Agent Builder in Workspace" },
        { value: "MCP + API", label: "Extensible action & tool ecosystem" },
        { value: "Governed", label: "Role-based sharing & admin controls" },
      ]}
      tabsSectionTitle="Agent Creation & Governance"
      tabs={[
        {
          id: "builder",
          label: "Agent Builder",
          heading: "Create custom domain agents in minutes—no code required.",
          summary:
            "Define custom instructions, starter prompts, pinned Document Sets, default models, and enabled tools from a guided editor.",
          highlights: [
            "Custom system & task prompts tailored to team standards",
            "Bind specific Document Sets or uploaded reference files",
            "Pin favorite agents directly to the Workspace sidebar",
          ],
          codeOrPromptTitle: "Agent Configuration",
          codeOrPromptBody:
            'Name: Security Review Copilot\nKnowledge: [InfoSec_Policies, Architecture_RFCs]\nTools: [Internal Search, Web Search]\nSharing: Engineering & Security Groups',
        },
        {
          id: "actions",
          label: "MCP & OpenAPI Actions",
          heading: "Connect agents to external tools and live workflows.",
          summary:
            "Attach Model Context Protocol (MCP) servers and custom OpenAPI specs with OAuth or token authentication.",
          highlights: [
            "Managed MCP Actions & OpenAPI tool registry in Admin",
            "Per-tool OAuth passthrough and credential management",
            "Built-in Code Interpreter & Web Search capabilities",
          ],
          codeOrPromptTitle: "Connected Tool Spec",
          codeOrPromptBody:
            "Tool Type: MCP Server / OpenAPI Schema\nAuth: OAuth2 Passthrough or Service Token\nExecution: Triggered transparently inside chat timeline",
        },
        {
          id: "governance",
          label: "Governance",
          heading: "Enterprise visibility and control over every agent.",
          summary:
            "Control who can create, publish, and invoke agents with group-level RBAC and usage analytics.",
          highlights: [
            "Private, group-shared, or organization-wide agent publishing",
            "Featured agent curation by Admins",
            "Usage & query history tracking in the Admin Console",
          ],
          codeOrPromptTitle: "Agent Access Policy",
          codeOrPromptBody:
            "Visibility: Group Restricted (Eng + Support)\nModel Policy: Approved Enterprise Providers Only\nAudit: All invocations logged for compliance",
        },
      ]}
      features={[
        {
          tag: "Starter Prompts",
          title: "Guided Onboarding Cards",
          description:
            "Publish curated starter prompt cards on each agent so teammates get value on their very first click.",
        },
        {
          tag: "Tool Calling",
          title: "Transparent Reasoning Steps",
          description:
            "Watch every search, tool invocation, and intermediate step unfold in real time inside the chat timeline.",
        },
        {
          tag: "Extensible",
          title: "OpenAPI & MCP Ready",
          description:
            "Bring your internal microservices and SaaS APIs straight into agent workflows with zero custom glue code.",
        },
      ]}
      relatedLinks={[
        {
          label: "AI Assistant",
          href: "/assistant",
          description: "Explore conversational AI, Deep Research, and Projects.",
        },
        {
          label: "Team Solutions",
          href: "/solutions",
          description: "See agent playbooks for Engineering, Sales, and Support.",
        },
        {
          label: "Platform Overview",
          href: "/platform",
          description: "Explore connectors, context, and API architecture.",
        },
      ]}
    />
  );
}
