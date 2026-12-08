import GleanSubpageTemplate from "@/components/marketing/GleanSubpageTemplate";

export default function SearchPage() {
  return (
    <GleanSubpageTemplate
      badge="Enterprise Search"
      title="Search everything your company knows,"
      accentWord="instantly."
      heroImage="/images/portrait-engineering.jpg"
      heroCaption="Hybrid semantic + lexical ranking scoped by live ACLs"
      heroMetric="< 1s Latency"
      calculatorWorkload="lookup"
      subtitle="Deliver relevant, permission-safe answers across documents, messages, code, and tickets—ranked by context, freshness, and team relevance."
      metrics={[
        { value: "< 1s", label: "Fast hybrid document retrieval" },
        { value: "Zero", label: "Unauthorized results surfaced" },
        { value: "100%", label: "Source-linked citations" },
      ]}
      tabsSectionTitle="How Enterprise Search Works"
      tabs={[
        {
          id: "hybrid",
          label: "Hybrid Ranking",
          heading: "Exact keyword matches meet deep semantic understanding.",
          summary:
            "Find exact Jira keys, error codes, or broad conceptual memos in a single search bar without memorizing folder paths.",
          highlights: [
            "Vector similarity + BM25 lexical scoring",
            "Source, date, tag, and document-set filtering",
            "Side-by-side document preview without leaving the workspace",
          ],
          codeOrPromptTitle: "Search Query Example",
          codeOrPromptBody:
            'Query: "OAuth callback timeout fix"\nFilters: source=[github, jira, slack] · time=last_30_days\nResult: Top 12 authorized chunks ranked with inline highlights',
        },
        {
          id: "acl",
          label: "Permissions",
          heading: "Native source permissions enforced on every query.",
          summary:
            "Users only retrieve snippets from public company sources or private files and channels they already have permission to view.",
          highlights: [
            "Continuous sync of external user & group ACLs",
            "Instant document pruning when access is revoked",
            "Private project files scoped strictly to authorized members",
          ],
          codeOrPromptTitle: "Permission Filter Check",
          codeOrPromptBody:
            "User: eng-member@company.com\nGroups: [eng-backend, all-hands]\nExcluded: [exec-confidential, hr-private]\nReturned: 100% authorized matches only",
        },
        {
          id: "unified",
          label: "Search + Chat",
          heading: "Seamlessly switch between Search and Conversational AI.",
          summary:
            "Use the header pill toggle in the workspace to jump straight from fast document lookup to synthesized chat answers.",
          highlights: [
            "One-click mode switcher inside the Workspace header",
            "Jump from any search hit into a follow-up AI conversation",
            "Filter by connector type, tags, or time range",
          ],
          codeOrPromptTitle: "Unified Omnibox Flow",
          codeOrPromptBody:
            "Mode: Search -> Instant ranked links & snippets\nMode: Chat   -> Synthesized answer with [1][2] citations",
        },
      ]}
      features={[
        {
          tag: "Personalization",
          title: "Context-Aware Results",
          description:
            "Prioritizes docs and conversations relevant to your department, recent projects, and active connectors.",
        },
        {
          tag: "Document Sets",
          title: "Curated Knowledge Scopes",
          description:
            "Admins can group high-signal repositories into Document Sets for teams and specialized assistants.",
        },
        {
          tag: "Citations",
          title: "Verify Every Claim",
          description:
            "Click any source pill to inspect the exact underlying document, owner, and last-updated timestamp.",
        },
      ]}
      relatedLinks={[
        {
          label: "AI Assistant",
          href: "/assistant",
          description: "Turn search results into grounded synthesis and briefs.",
        },
        {
          label: "Platform Overview",
          href: "/platform",
          description: "See connectors, indexing, and Enterprise Context.",
        },
        {
          label: "Team Solutions",
          href: "/solutions",
          description: "How Engineering, Sales, and Support use Search.",
        },
      ]}
    />
  );
}
