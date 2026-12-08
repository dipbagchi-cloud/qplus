import GleanSubpageTemplate from "@/components/marketing/GleanSubpageTemplate";

export default function AssistantPage() {
  return (
    <GleanSubpageTemplate
      badge="AI Assistant"
      title="An expert AI coworker grounded in"
      accentWord="your data."
      heroImage="/images/portrait-gtm.jpg"
      heroCaption="Grounded Deep Research & multi-model routing"
      heroMetric="93% Citation Match"
      calculatorWorkload="balanced"
      subtitle="Move beyond generic chat. Synthesize internal research, analyze uploaded files, write on-brand briefs, and verify every answer with inline citations."
      metrics={[
        { value: "Deep", label: "Multi-step research & synthesis" },
        { value: "Multi-Model", label: "Side-by-side model selection" },
        { value: "Private", label: "Projects, prompts & memory" },
      ]}
      tabsSectionTitle="Assistant Capabilities"
      tabs={[
        {
          id: "research",
          label: "Deep Research",
          heading: "Synthesize complex topics across dozens of internal sources.",
          summary:
            "Toggle Deep Research directly from the composer to decompose multi-part questions, cross-reference documents, and produce structured briefs.",
          highlights: [
            "Automatic query decomposition across connected repositories",
            "Streaming reasoning timeline with live source inspection",
            "Inline clickable citations linking back to original docs",
          ],
          codeOrPromptTitle: "Deep Research Prompt",
          codeOrPromptBody:
            'Prompt: "Compare our Q2 vs Q3 onboarding drop-off across support tickets and product specs."\nTimeline: Searching Zendesk -> Reading Confluence RFC -> Synthesizing report [1][2][3]',
        },
        {
          id: "files",
          label: "Files & Projects",
          heading: "Organize ongoing work inside dedicated Project workspaces.",
          summary:
            "Attach PDFs, spreadsheets, or docs to persistent Projects with shared context instructions and scoped chat histories.",
          highlights: [
            "Drag-and-drop file analysis inside chat",
            "Persistent project instructions and file libraries",
            "Personal prompt shortcuts triggered with slash commands",
          ],
          codeOrPromptTitle: "Project Context Setup",
          codeOrPromptBody:
            "Project: Enterprise Rollout Q4\nFiles: [Architecture_Spec.pdf, SLA_Matrix.xlsx]\nConversations: 12 active threads sharing project context",
        },
        {
          id: "models",
          label: "Multi-Model",
          heading: "Choose or compare the best model for every task.",
          summary:
            "Select from configured enterprise LLM providers right from the workspace—or run multi-model comparisons side by side.",
          highlights: [
            "Supports OpenAI, Anthropic, Google Gemini & self-hosted LLMs",
            "Default & per-assistant model configuration in Admin",
            "Code Interpreter, Web Search & Image Generation tools",
          ],
          codeOrPromptTitle: "Model Orchestration",
          codeOrPromptBody:
            "Primary: Claude / GPT / Gemini\nTools: Internal Search + Web Search + Code Interpreter\nOutput: Grounded, citation-backed Markdown & code",
        },
      ]}
      features={[
        {
          tag: "Citations",
          title: "Zero-Guesswork Grounding",
          description:
            "Every factual claim maps to a retrievable document chunk inside the right-hand Sources panel.",
        },
        {
          tag: "Personalization",
          title: "Prompt Shortcuts & Memory",
          description:
            "Save reusable prompt workflows and personalize assistant style in User Settings.",
        },
        {
          tag: "Collaboration",
          title: "Shareable Chat Sessions",
          description:
            "Share verified research threads with teammates securely while respecting access policies.",
        },
      ]}
      relatedLinks={[
        {
          label: "AI Agents",
          href: "/agents-overview",
          description: "Automate multi-step workflows with custom agents.",
        },
        {
          label: "Enterprise Search",
          href: "/search",
          description: "Instant permission-aware lookup across 100+ apps.",
        },
        {
          label: "Security & Governance",
          href: "/security",
          description: "RBAC, rate limits, and zero-retention guarantees.",
        },
      ]}
    />
  );
}
