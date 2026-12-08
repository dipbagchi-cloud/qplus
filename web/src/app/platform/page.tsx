import GleanSubpageTemplate from "@/components/marketing/GleanSubpageTemplate";

export default function PlatformPage() {
  return (
    <GleanSubpageTemplate
      badge="Work AI Platform"
      title="Built on unified"
      accentWord="Enterprise Context."
      heroImage="/images/team-collab-hero.jpg"
      heroCaption="Unified enterprise connectors + Knowledge Graph context"
      heroMetric="100+ Connectors"
      calculatorWorkload="balanced"
      subtitle="Connect every SaaS app, repository, and team into one permission-aware index—powering search, AI chat, and multi-step agents from a single control plane."
      metrics={[
        { value: "100+", label: "Connectors & action integrations" },
        { value: "100%", label: "Live source permission inheritance" },
        { value: "Multi-LLM", label: "Model routing across leading providers" },
      ]}
      tabsSectionTitle="Platform Architecture Layers"
      tabs={[
        {
          id: "connectors",
          label: "Connectors & Sync",
          heading: "Continuous, incremental ingestion across every workplace app.",
          summary:
            "Dedicated docfetching and docprocessing pipelines pull documents, metadata, and permission groups on configurable schedules.",
          highlights: [
            "Slack, Google Drive, SharePoint, Jira, GitHub, Confluence, Salesforce & more",
            "Automatic permission group syncing & pruning of deleted records",
            "User-uploaded files & project folders unified alongside org connectors",
          ],
          codeOrPromptTitle: "Connector Sync Pipeline",
          codeOrPromptBody:
            "1. Fetch incremental docs & external ACLs\n2. Chunk + contextualize + embed\n3. Index hybrid vectors + metadata filters\n4. Enforce user group visibility at query time",
        },
        {
          id: "context",
          label: "Enterprise Context",
          heading: "Structured Knowledge & Document Sets that reflect your org.",
          summary:
            "Organize connectors into Document Sets, configure Knowledge Graph entity schemas in Admin, and map user groups cleanly.",
          highlights: [
            "Document Sets scope assistants to exact repositories",
            "Admin Knowledge Graph schema editor (/admin/kg) for grounded sources",
            "Federated connectors for live external API queries",
          ],
          codeOrPromptTitle: "Context Graph Mapping",
          codeOrPromptBody:
            "Sources: [Jira, Linear, GitHub, Salesforce, Fireflies]\nEntities: Ticket -> PullRequest -> Account -> Employee\nAccess: Filtered strictly by allowed_docs & ACL groups",
        },
        {
          id: "governance",
          label: "Model Hub & APIs",
          heading: "Centralized LLM configuration, tracing, and REST APIs.",
          summary:
            "Manage OpenAI, Anthropic, Gemini, Bedrock, Azure, or self-hosted endpoints with token rate limits and service accounts.",
          highlights: [
            "Per-feature and per-assistant model configuration",
            "MCP & OpenAPI action bindings for tool-calling agents",
            "Service accounts, API keys, and query history auditing",
          ],
          codeOrPromptTitle: "Unified API Gateway",
          codeOrPromptBody:
            "POST /api/chat/send-chat-message\nPOST /api/chat/create-chat-session\nGET  /api/admin/kg/entity-types\nAll authenticated via session cookie or API key",
        },
      ]}
      features={[
        {
          tag: "Hybrid Retrieval",
          title: "Semantic + Keyword Precision",
          description:
            "Combines dense embeddings with exact lexical matching and reranking so acronyms, ticket IDs, and concepts are never missed.",
        },
        {
          tag: "Multi-Model",
          title: "Freedom of Model Choice",
          description:
            "Switch or compare models per conversation without rewriting prompts, connectors, or permissions.",
        },
        {
          tag: "Admin Control",
          title: "Full Operational Visibility",
          description:
            "Monitor indexing attempts, connector health, usage analytics, and spending limits from one Admin Console.",
        },
      ]}
      relatedLinks={[
        {
          label: "Enterprise Search",
          href: "/search",
          description: "Explore permission-aware search across every app.",
        },
        {
          label: "AI Assistant",
          href: "/assistant",
          description: "See grounded chat, Deep Research, and citations.",
        },
        {
          label: "Security & Governance",
          href: "/security",
          description: "Inspect ACL enforcement and enterprise controls.",
        },
      ]}
    />
  );
}
