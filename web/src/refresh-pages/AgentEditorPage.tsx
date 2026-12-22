"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Globe,
  Link2,
  Rocket,
  Sparkles,
  TerminalSquare,
  Wand2,
  Workflow,
  Wrench,
} from "lucide-react";
import { cn } from "@opal/utils";
import {
  useAgentCatalog,
  usePersonaWorkflow,
} from "@/lib/agents/workflowHooks";
import {
  savePersonaWorkflow,
  triggerWorkflowRun,
} from "@/lib/agents/workflowSvc";
import { AgentWorkflowUpsertPayload } from "@/lib/agents/workflowTypes";
import AgentWorkflowStep, {
  buildDefaultStepsGraph,
  WorkflowSubTab,
} from "@/sections/agents/workflow/AgentWorkflowStep";
import { SettingsLayouts } from "@opal/layouts";
import * as GeneralLayouts from "@/layouts/general-layouts";
import { Button, Card, Divider, MessageCard } from "@opal/components";
import { Hoverable, Disabled } from "@opal/core";
import { FullAgent, PersonaSharingStatus } from "@/lib/agents/types";
import { buildAgentAvatarUrl } from "@/lib/agents/utils";
import { Formik, Form, FieldArray } from "formik";
import * as Yup from "yup";
import InputTypeInField from "@/refresh-components/form/InputTypeInField";
import InputTextAreaField from "@/refresh-components/form/InputTextAreaField";
import InputTypeInElementField from "@/refresh-components/form/InputTypeInElementField";
import InputDatePickerField from "@/refresh-components/form/InputDatePickerField";
import {
  Card as CardLayout,
  Content,
  ContentAction,
  InputHorizontal,
  InputVertical,
} from "@opal/layouts";
import { useFormikContext } from "formik";
import ModelSelector from "@/sections/model-selector/ModelSelector";
import {
  STARTER_MESSAGES_EXAMPLES,
  MAX_CHARACTERS_STARTER_MESSAGE,
  MAX_CHARACTERS_AGENT_DESCRIPTION,
} from "@/lib/constants";
import {
  IMAGE_GENERATION_TOOL_ID,
  WEB_SEARCH_TOOL_ID,
  PYTHON_TOOL_ID,
  SEARCH_TOOL_ID,
  OPEN_URL_TOOL_ID,
  CODING_AGENT_TOOL_ID,
} from "@/app/app/components/tools/constants";
import Text from "@/refresh-components/texts/Text";
import SimpleCollapsible from "@/refresh-components/SimpleCollapsible";
import SwitchField from "@/refresh-components/form/SwitchField";
import { Tooltip } from "@opal/components";
import { useDocumentSets } from "@/app/admin/documents/sets/hooks";
import { useProjectsContext } from "@/providers/ProjectsContext";
import { useCreateModal } from "@/refresh-components/contexts/ModalContext";
import { toast } from "@/hooks/useToast";
import UserFilesModal from "@/sections/modals/UserFilesModal";
import {
  ProjectFile,
  UserFileStatus,
} from "@/app/app/projects/projectsService";
import { Popover, PopoverMenu } from "@opal/components";
import LineItem from "@/refresh-components/buttons/LineItem";
import {
  SvgActions,
  SvgExpand,
  SvgEye,
  SvgEyeOff,
  SvgFold,
  SvgImage,
  SvgLock,
  SvgOnyxOctagon,
  SvgOrganization,
  SvgSliders,
  SvgTag,
  SvgUsers,
  SvgTrash,
  SvgSimpleLoader,
} from "@opal/icons";
import CustomAgentAvatar, {
  agentAvatarIconMap,
} from "@/refresh-components/avatars/CustomAgentAvatar";
import InputAvatar from "@/refresh-components/inputs/InputAvatar";
import SquareButton from "@/refresh-components/buttons/SquareButton";
import { useAgents, useLabels } from "@/lib/agents/hooks";
import { createAgent, updateAgent } from "@/lib/agents/svc";
import InputChipField from "@/refresh-components/inputs/InputChipField";
import { AgentUpsertParameters } from "@/lib/agents/types";
import { useMcpServersForAgentEditor } from "@/lib/agents/hooks";
import useOpenApiTools from "@/hooks/useOpenApiTools";
import { useAvailableTools } from "@/hooks/useAvailableTools";
import { getActionIcon } from "@/lib/tools/mcpUtils";
import { MCPServer, MCPTool, ToolSnapshot } from "@/lib/tools/interfaces";
import { InputTypeIn } from "@opal/components";
import useFilter from "@/hooks/useFilter";
import EnabledCount from "@/refresh-components/EnabledCount";
import { useAppRouter } from "@/hooks/appNavigation";
import { isDateInFuture } from "@/lib/dateUtils";
import {
  deleteAgent,
  parseErrorDetail,
  toggleAgentListed,
  updateAgentShares,
} from "@/lib/agents/svc";
import { useTierAtLeast } from "@/hooks/useTierAtLeast";
import { Tier } from "@/lib/settings/types";
import ConfirmationModalLayout from "@/refresh-components/layouts/ConfirmationModalLayout";
import ShareAgentModal, {
  ShareDraftState,
} from "@/sections/modals/ShareAgentModal";
import AgentKnowledgePane from "@/sections/knowledge/AgentKnowledgePane";
import { ValidSources } from "@/lib/types";
import { useSettings } from "@/lib/settings/hooks";
import { useUser } from "@/providers/UserProvider";

interface AgentIconEditorProps {
  existingAgent?: FullAgent | null;
}

function FormWarningsEffect() {
  const { values, setStatus } = useFormikContext<{
    web_search: boolean;
    open_url: boolean;
  }>();

  useEffect(() => {
    const warnings: Record<string, string> = {};
    if (values.web_search && !values.open_url) {
      warnings.open_url =
        "Web Search without the ability to open URLs can lead to significantly worse web based results.";
    }
    setStatus({ warnings });
  }, [values.web_search, values.open_url, setStatus]);

  return null;
}

function AgentIconEditor({ existingAgent }: AgentIconEditorProps) {
  const { values, setFieldValue } = useFormikContext<{
    name: string;
    icon_name: string | null;
    uploaded_image_id: string | null;
    remove_image: boolean | null;
  }>();
  const [uploadedImagePreview, setUploadedImagePreview] = useState<
    string | null
  >(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Clear previous preview to free memory
    setUploadedImagePreview(null);

    // Clear selected icon and remove_image flag when uploading an image
    setFieldValue("icon_name", null);
    setFieldValue("remove_image", false);

    // Show preview immediately
    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload the file
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/persona/upload-image", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        console.error("Failed to upload image");
        setUploadedImagePreview(null);
        return;
      }

      const { file_id } = await response.json();
      setFieldValue("uploaded_image_id", file_id);
      setPopoverOpen(false);
    } catch (error) {
      console.error("Upload error:", error);
      setUploadedImagePreview(null);
    }
  }

  const imageSrc = uploadedImagePreview
    ? uploadedImagePreview
    : values.uploaded_image_id && existingAgent?.id != null
      ? buildAgentAvatarUrl(existingAgent.id)
      : values.icon_name
        ? undefined
        : values.remove_image
          ? undefined
          : existingAgent?.uploaded_image_id
            ? buildAgentAvatarUrl(existingAgent.id)
            : undefined;

  function handleIconClick(iconName: string | null) {
    setFieldValue("icon_name", iconName);
    setFieldValue("uploaded_image_id", null);
    setFieldValue("remove_image", true);
    setUploadedImagePreview(null);
    setPopoverOpen(false);

    // Reset the file input so the same file can be uploaded again later
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <Popover.Trigger asChild>
          <Hoverable.Root group="inputAvatar" width="fit">
            <InputAvatar className="relative flex flex-col items-center justify-center h-30 w-30">
              {/* We take the `InputAvatar`'s height/width (in REM) and multiply it by 16 (the REM -> px conversion factor). */}
              <CustomAgentAvatar
                size={imageSrc ? 7.5 * 16 : 40}
                src={imageSrc}
                iconName={values.icon_name ?? undefined}
                name={values.name}
              />
              {/* TODO(@raunakab): migrate to opal Button once className/iconClassName is resolved */}
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 mb-2">
                <Hoverable.Item group="inputAvatar" variant="appear-on-hover">
                  <Button prominence="secondary" size="md">
                    Edit
                  </Button>
                </Hoverable.Item>
              </div>
            </InputAvatar>
          </Hoverable.Root>
        </Popover.Trigger>
        <Popover.Content>
          <PopoverMenu>
            {[
              <LineItem
                key="upload-image"
                icon={SvgImage}
                onClick={() => fileInputRef.current?.click()}
                emphasized
              >
                Upload Image
              </LineItem>,
              null,
              <div key="icon-grid" className="grid grid-cols-4 gap-1">
                <SquareButton
                  key="default-icon"
                  icon={() => (
                    <CustomAgentAvatar name={values.name} size={30} />
                  )}
                  onClick={() => handleIconClick(null)}
                  transient={!imageSrc && values.icon_name === null}
                />
                {Object.keys(agentAvatarIconMap).map((iconName) => (
                  <SquareButton
                    key={iconName}
                    onClick={() => handleIconClick(iconName)}
                    icon={() => (
                      <CustomAgentAvatar iconName={iconName} size={30} />
                    )}
                    transient={values.icon_name === iconName}
                  />
                ))}
              </div>,
            ]}
          </PopoverMenu>
        </Popover.Content>
      </Popover>
    </>
  );
}

interface OpenApiToolCardProps {
  tool: ToolSnapshot;
}

function OpenApiToolCard({ tool }: OpenApiToolCardProps) {
  const toolFieldName = `openapi_tool_${tool.id}`;

  return (
    <Card border="solid" rounding="lg">
      <InputHorizontal
        icon={SvgActions}
        title={tool.display_name || tool.name}
        description={tool.description}
        withLabel={toolFieldName}
      >
        <SwitchField name={toolFieldName} />
      </InputHorizontal>
    </Card>
  );
}

interface MCPServerCardProps {
  server: MCPServer;
  tools: MCPTool[];
  isLoading: boolean;
}

function MCPServerCard({
  server,
  tools: enabledTools,
  isLoading,
}: MCPServerCardProps) {
  const [isFolded, setIsFolded] = useState(false);
  const { values, setFieldValue, getFieldMeta } = useFormikContext<any>();
  const serverFieldName = `mcp_server_${server.id}`;
  const isServerEnabled = values[serverFieldName]?.enabled ?? false;
  const {
    query,
    setQuery,
    filtered: filteredTools,
  } = useFilter(enabledTools, (tool) => `${tool.name} ${tool.description}`);

  // Calculate enabled and total tool counts
  const enabledCount = enabledTools.filter((tool) => {
    const toolFieldValue = values[serverFieldName]?.[`tool_${tool.id}`];
    return toolFieldValue === true;
  }).length;

  const hasTools = enabledTools.length > 0 && filteredTools.length > 0;

  let cardContent: React.ReactNode | undefined;
  if (isLoading) {
    cardContent = (
      <div className="flex flex-col gap-2 p-2">
        <GeneralLayouts.Section padding={1}>
          <SvgSimpleLoader />
        </GeneralLayouts.Section>
      </div>
    );
  } else if (hasTools) {
    cardContent = (
      <GeneralLayouts.Section gap={0.5} padding={0.5}>
        {filteredTools.map((tool) => {
          const toolDisabled =
            !tool.isAvailable ||
            !getFieldMeta<boolean>(`${serverFieldName}.enabled`).value;
          return (
            <Disabled key={tool.id} disabled={toolDisabled}>
              <Card border="solid" rounding="md" padding="sm">
                <ContentAction
                  icon={tool.icon ?? SvgSliders}
                  title={tool.name}
                  description={tool.description}
                  sizePreset="main-ui"
                  variant="section"
                  padding="fit"
                  rightChildren={
                    <SwitchField
                      name={`${serverFieldName}.tool_${tool.id}`}
                      disabled={!isServerEnabled}
                    />
                  }
                />
              </Card>
            </Disabled>
          );
        })}
      </GeneralLayouts.Section>
    );
  }

  return (
    <Card
      expandable
      expanded={!isFolded}
      border="solid"
      rounding="lg"
      padding="sm"
      expandedContent={cardContent}
    >
      <CardLayout.Header
        bottomChildren={
          <GeneralLayouts.Section flexDirection="row" gap={0.5}>
            <InputTypeIn
              placeholder="Search tools..."
              variant="internal"
              searchIcon
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {enabledTools.length > 0 && (
              <Button
                prominence="internal"
                rightIcon={isFolded ? SvgExpand : SvgFold}
                onClick={() => setIsFolded((prev) => !prev)}
              >
                {isFolded ? "Expand" : "Fold"}
              </Button>
            )}
          </GeneralLayouts.Section>
        }
      >
        <div className="p-2">
          <ContentAction
            icon={getActionIcon(server.server_url, server.name)}
            title={server.name}
            description={server.description}
            sizePreset="main-ui"
            variant="section"
            padding="fit"
            rightChildren={
              <GeneralLayouts.Section
                flexDirection="row"
                gap={0.5}
                alignItems="start"
              >
                <EnabledCount
                  enabledCount={enabledCount}
                  totalCount={enabledTools.length}
                />
                <SwitchField
                  name={`${serverFieldName}.enabled`}
                  onCheckedChange={(checked) => {
                    enabledTools.forEach((tool) => {
                      setFieldValue(
                        `${serverFieldName}.tool_${tool.id}`,
                        checked
                      );
                    });
                    if (!checked) return;
                    setIsFolded(false);
                  }}
                />
              </GeneralLayouts.Section>
            }
          />
        </div>
      </CardLayout.Header>
    </Card>
  );
}

function AgentStarterMessages() {
  const max_starters = STARTER_MESSAGES_EXAMPLES.length;

  const { values } = useFormikContext<{
    starter_messages: string[];
  }>();

  const starters = values.starter_messages || [];

  // Count how many non-empty starters we have
  const filledStarters = starters.filter((s) => s).length;
  const canAddMore = filledStarters < max_starters;

  // Show at least 1, or all filled ones, or filled + 1 empty (up to max)
  const visibleCount = Math.min(
    max_starters,
    Math.max(
      1,
      filledStarters === 0 ? 1 : filledStarters + (canAddMore ? 1 : 0)
    )
  );

  return (
    <FieldArray name="starter_messages">
      {(arrayHelpers) => (
        <GeneralLayouts.Section gap={0.5}>
          {Array.from({ length: visibleCount }, (_, i) => (
            <InputTypeInElementField
              key={`starter_messages.${i}`}
              name={`starter_messages.${i}`}
              placeholder={
                STARTER_MESSAGES_EXAMPLES[i] ||
                "Enter a conversation starter..."
              }
              onRemove={() => arrayHelpers.remove(i)}
            />
          ))}
        </GeneralLayouts.Section>
      )}
    </FieldArray>
  );
}

export interface AgentEditorPageProps {
  agent?: FullAgent;
  refreshAgent?: () => void;
}

type BuilderStepId =
  | "identity"
  | "knowledge"
  | "tools"
  | "deploy"
  | "workflow";

const BUILDER_STEPS: {
  id: BuilderStepId;
  num: number;
  title: string;
  subtitle: string;
  Icon: typeof Sparkles;
  gradient: string;
  activeBg: string;
  ring: string;
}[] = [
  {
    id: "identity",
    num: 1,
    title: "Identity",
    subtitle: "Name, role & persona",
    Icon: Sparkles,
    gradient: "from-[#4285F4] to-[#6366F1]",
    activeBg:
      "border-[#4285F4]/40 bg-gradient-to-r from-[#4285F4]/10 via-[#6366F1]/5 to-transparent",
    ring: "shadow-[0_6px_18px_-6px_rgba(66,133,244,0.45)]",
  },
  {
    id: "knowledge",
    num: 2,
    title: "Knowledge",
    subtitle: "Docs & data sources",
    Icon: BookOpen,
    gradient: "from-[#10B981] to-[#06B6D4]",
    activeBg:
      "border-[#10B981]/40 bg-gradient-to-r from-[#10B981]/10 via-[#06B6D4]/5 to-transparent",
    ring: "shadow-[0_6px_18px_-6px_rgba(16,185,129,0.45)]",
  },
  {
    id: "tools",
    num: 3,
    title: "Tools",
    subtitle: "Actions & connectors",
    Icon: Wrench,
    gradient: "from-[#9B72CB] to-[#EC4899]",
    activeBg:
      "border-[#9B72CB]/40 bg-gradient-to-r from-[#9B72CB]/12 via-[#EC4899]/5 to-transparent",
    ring: "shadow-[0_6px_18px_-6px_rgba(155,114,203,0.45)]",
  },
  {
    id: "deploy",
    num: 4,
    title: "Deploy",
    subtitle: "Model, sharing & rules",
    Icon: Rocket,
    gradient: "from-[#F59E0B] to-[#EF4444]",
    activeBg:
      "border-[#F59E0B]/40 bg-gradient-to-r from-[#F59E0B]/10 via-[#EF4444]/5 to-transparent",
    ring: "shadow-[0_6px_18px_-6px_rgba(245,158,11,0.45)]",
  },
  {
    id: "workflow",
    num: 5,
    title: "Workflow",
    subtitle: "Tasks & schedules",
    Icon: Workflow,
    gradient: "from-[#0EA5E9] to-[#343CED]",
    activeBg:
      "border-[#0EA5E9]/40 bg-gradient-to-r from-[#0EA5E9]/10 via-[#343CED]/5 to-transparent",
    ring: "shadow-[0_6px_18px_-6px_rgba(14,165,233,0.45)]",
  },
];

interface GeminiStudioPreset {
  id: string;
  label: string;
  tagline: string;
  gradient: string;
  pillTint: string;
  name: string;
  description: string;
  instructions: string;
  starters: string[];
  enableKnowledge?: boolean;
  tools: {
    code_interpreter?: boolean;
    web_search?: boolean;
    open_url?: boolean;
    image_generation?: boolean;
  };
}

const GEMINI_STUDIO_PRESETS: GeminiStudioPreset[] = [
  {
    id: "analyst",
    label: "Dashboard & Data Gem",
    tagline: "Excel, charts & live HTML",
    gradient: "from-[#4285F4] to-[#06B6D4]",
    pillTint: "border-[#4285F4]/30 bg-[#4285F4]/8 hover:bg-[#4285F4]/14 text-[#1A73E8] dark:text-[#8AB4F8]",
    name: "Executive Data & Dashboard Gem",
    description:
      "Transforms uploaded spreadsheets and metrics into interactive HTML dashboards, formatted Excel workbooks, and PDF briefings.",
    instructions:
      "You are an executive analytics and visualization specialist. When files are attached, inspect them immediately using the `python` tool in the current working directory. Produce clean KPI summaries, interactive self-contained HTML dashboards, styled Excel workbooks, and executive PDF reports with clear takeaways.",
    starters: [
      "Build an interactive HTML leadership dashboard from my attached Excel file",
      "Create a formatted multi-sheet Excel report with charts and variance formulas",
      "Generate an executive PDF summary highlighting top risks and growth drivers",
    ],
    enableKnowledge: true,
    tools: { code_interpreter: true },
  },
  {
    id: "research",
    label: "Deep Research Gem",
    tagline: "Web + workspace synthesis",
    gradient: "from-[#10B981] to-[#0EA5E9]",
    pillTint: "border-[#10B981]/30 bg-[#10B981]/8 hover:bg-[#10B981]/14 text-[#0F9D58] dark:text-[#6EE7B7]",
    name: "Strategic Research Gem",
    description:
      "Synthesizes internal knowledge bases with live web intelligence into cited, decision-ready briefs.",
    instructions:
      "You are a strategic research partner. Cross-check internal documents with authoritative live web sources, open key URLs for depth, cite every factual claim inline, and structure insights with clear executive recommendations.",
    starters: [
      "Compare our latest product roadmap against top market competitors",
      "Summarize recent industry trends and cite primary sources",
      "Draft an executive briefing memo from our internal docs",
    ],
    enableKnowledge: true,
    tools: { web_search: true, open_url: true },
  },
  {
    id: "slides",
    label: "Deck & Docs Studio",
    tagline: "PPTX slides & Word briefs",
    gradient: "from-[#9B72CB] to-[#EC4899]",
    pillTint: "border-[#9B72CB]/35 bg-[#9B72CB]/10 hover:bg-[#9B72CB]/16 text-[#7C3AED] dark:text-[#D8B4FE]",
    name: "Presentation & Document Studio",
    description:
      "Crafts polished 16:9 PowerPoint decks, structured Word proposals, and crisp client-ready PDFs.",
    instructions:
      "You are a presentation and document designer. Use the `python` tool (`python-pptx`, `python-docx`, `fpdf`, `matplotlib`) to build cohesive, visually balanced slide decks, executive Word documents, and formatted PDFs ready for immediate download.",
    starters: [
      "Create a 6-slide 16:9 PowerPoint deck summarizing Q4 performance",
      "Generate a styled Word proposal document with KPI tables and roadmap",
      "Turn these notes into an executive one-pager PDF",
    ],
    tools: { code_interpreter: true, web_search: true },
  },
  {
    id: "creative",
    label: "Creative Studio Gem",
    tagline: "Copy, concepts & visuals",
    gradient: "from-[#F59E0B] to-[#EA4335]",
    pillTint: "border-[#F59E0B]/35 bg-[#F59E0B]/10 hover:bg-[#F59E0B]/16 text-[#D97706] dark:text-[#FCD34D]",
    name: "Creative Launch Partner",
    description:
      "Brainstorms campaigns, product messaging, launch copy, and visual concepts with energetic polish.",
    instructions:
      "You are a creative director and launch strategist. Offer bold, memorable headlines, distinct tonal options, structured campaign angles, and crisp visual prompts tailored to the audience.",
    starters: [
      "Brainstorm 5 bold launch taglines and hero copy concepts",
      "Write a product announcement email sequence for enterprise leaders",
      "Design a launch narrative with key talking points and FAQs",
    ],
    tools: { web_search: true, image_generation: true },
  },
];

function getDefaultBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export default function AgentEditorPage({
  agent: existingAgent,
  refreshAgent,
}: AgentEditorPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateSlug = searchParams?.get("template") ?? null;
  const requestedStep = searchParams?.get("step") as BuilderStepId | null;
  const requestedSubTab = searchParams?.get("subtab") as WorkflowSubTab | null;

  const appRouter = useAppRouter();
  const { refresh: refreshAgents } = useAgents();
  const { catalog } = useAgentCatalog();
  const { workflow: existingWorkflow, refresh: refreshWorkflow } =
    usePersonaWorkflow(existingAgent?.id ?? null);

  const [activeStep, setActiveStep] = useState<BuilderStepId>(
    requestedStep &&
      BUILDER_STEPS.some((s) => s.id === requestedStep)
      ? requestedStep
      : "identity"
  );
  const [workflowSubTab, setWorkflowSubTab] = useState<WorkflowSubTab>(
    requestedSubTab &&
      ["task", "schedule", "new_docs", "runs"].includes(requestedSubTab)
      ? requestedSubTab
      : "task"
  );
  const [workflowDirty, setWorkflowDirty] = useState(false);
  const [isRunningNow, setIsRunningNow] = useState(false);
  const runAfterSaveRef = useRef(false);

  useEffect(() => {
    const el = document.getElementById("page-wrapper-scroll-container");
    if (el) {
      el.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [activeStep]);

  const selectedTemplate = useMemo(() => {
    if (!templateSlug || !catalog || existingAgent) return null;
    return catalog.templates.find((t) => t.id === templateSlug) ?? null;
  }, [templateSlug, catalog, existingAgent]);

  const baseWorkflowDraft = useMemo<AgentWorkflowUpsertPayload>(() => {
    if (existingWorkflow) {
      return {
        mode: existingWorkflow.mode,
        task_prompt: existingWorkflow.task_prompt,
        steps_json:
          existingWorkflow.steps_json ??
          buildDefaultStepsGraph(existingWorkflow.task_prompt),
        review_before_acting: existingWorkflow.review_before_acting,
        schedule_enabled: existingWorkflow.schedule_enabled,
        schedule_frequency: existingWorkflow.schedule_frequency,
        schedule_hour: existingWorkflow.schedule_hour,
        schedule_minute: existingWorkflow.schedule_minute,
        schedule_weekdays: existingWorkflow.schedule_weekdays,
        schedule_day_of_month: existingWorkflow.schedule_day_of_month,
        schedule_interval_minutes: existingWorkflow.schedule_interval_minutes,
        schedule_cron: existingWorkflow.schedule_cron,
        schedule_timezone:
          existingWorkflow.schedule_timezone &&
          existingWorkflow.schedule_timezone !== "UTC"
            ? existingWorkflow.schedule_timezone
            : getDefaultBrowserTimezone(),
        trigger_on_new_docs: existingWorkflow.trigger_on_new_docs,
        new_docs_config: existingWorkflow.new_docs_config ?? {
          document_set_ids: [],
        },
        catalog_template_id: existingWorkflow.catalog_template_id,
      };
    }

    if (selectedTemplate) {
      return {
        mode: selectedTemplate.workflow_mode,
        task_prompt: selectedTemplate.task_prompt,
        steps_json:
          selectedTemplate.steps_json ??
          buildDefaultStepsGraph(selectedTemplate.task_prompt),
        review_before_acting: selectedTemplate.review_before_acting,
        schedule_enabled: selectedTemplate.default_schedule?.enabled ?? false,
        schedule_frequency:
          selectedTemplate.default_schedule?.frequency ?? "weekdays",
        schedule_hour: selectedTemplate.default_schedule?.hour ?? 8,
        schedule_minute: selectedTemplate.default_schedule?.minute ?? 0,
        schedule_weekdays: selectedTemplate.default_schedule?.weekdays ?? [
          1, 2, 3, 4, 5,
        ],
        schedule_day_of_month: 1,
        schedule_interval_minutes: 30,
        schedule_cron: "0 8 * * 1-5",
        schedule_timezone: getDefaultBrowserTimezone(),
        trigger_on_new_docs: false,
        new_docs_config: { document_set_ids: [] },
        catalog_template_id: selectedTemplate.id,
      };
    }

    return {
      mode: "simple",
      task_prompt: "",
      steps_json: buildDefaultStepsGraph(""),
      review_before_acting: false,
      schedule_enabled: false,
      schedule_frequency: "weekdays",
      schedule_hour: 8,
      schedule_minute: 0,
      schedule_weekdays: [1, 2, 3, 4, 5],
      schedule_day_of_month: 1,
      schedule_interval_minutes: 30,
      schedule_cron: "0 8 * * 1-5",
      schedule_timezone: getDefaultBrowserTimezone(),
      trigger_on_new_docs: false,
      new_docs_config: { document_set_ids: [] },
      catalog_template_id: null,
    };
  }, [existingWorkflow, selectedTemplate]);

  const [workflowOverride, setWorkflowOverride] =
    useState<AgentWorkflowUpsertPayload | null>(null);
  const workflowDraft = workflowOverride ?? baseWorkflowDraft;
  const setWorkflowDraft = useCallback(
    (next: AgentWorkflowUpsertPayload) => {
      setWorkflowOverride(next);
    },
    []
  );
  const shareAgentModal = useCreateModal();
  const deleteAgentModal = useCreateModal();
  const { isAdmin } = useUser();
  // Feature/unlist are admin-only surfaces — never shown to non-admin
  // owners or editors (ENG-4179)
  const canUpdateFeaturedStatus = isAdmin;
  const { vectorDbEnabled } = useSettings();
  const businessTier = useTierAtLeast(Tier.BUSINESS);

  // Labels are edited in the Share Agent section and saved with the form
  const { labels: allLabels, createLabel } = useLabels();
  const [labelInputValue, setLabelInputValue] = useState("");
  const addAgentLabel = useCallback(
    async (
      name: string,
      labelIds: number[],
      setFieldValue: (field: string, value: number[]) => void
    ) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const existing = allLabels?.find(
        (label) => label.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        if (!labelIds.includes(existing.id)) {
          setFieldValue("label_ids", [...labelIds, existing.id]);
        }
      } else {
        const newLabel = await createLabel(trimmed);
        if (newLabel) {
          setFieldValue("label_ids", [...labelIds, newLabel.id]);
        }
      }
      setLabelInputValue("");
    },
    [allLabels, createLabel]
  );

  const [isTogglingListed, setIsTogglingListed] = useState(false);
  const handleToggleListed = useCallback(async () => {
    if (!existingAgent) return;
    setIsTogglingListed(true);
    try {
      await toggleAgentListed(existingAgent.id, existingAgent.is_listed);
      refreshAgent?.();
      await refreshAgents();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to toggle visibility"
      );
    } finally {
      setIsTogglingListed(false);
    }
  }, [existingAgent, refreshAgent, refreshAgents]);

  // Hooks for Knowledge section
  const { allRecentFiles, beginUpload } = useProjectsContext();
  const { data: documentSets } = useDocumentSets();
  const userFilesModal = useCreateModal();
  const [presentingDocument, setPresentingDocument] = useState<{
    document_id: string;
    semantic_identifier: string;
  } | null>(null);

  const { mcpData, isLoading: isMcpLoading } = useMcpServersForAgentEditor();
  const { openApiTools: openApiToolsRaw, isLoading: isOpenApiLoading } =
    useOpenApiTools();

  const mcpServers = mcpData?.mcp_servers ?? [];
  const openApiTools = openApiToolsRaw ?? [];

  // Check if the *BUILT-IN* tools are available.
  // The built-in tools are:
  // - image-gen
  // - web-search
  // - code-interpreter
  const { tools: availableTools, isLoading: isToolsLoading } =
    useAvailableTools();
  const searchTool = availableTools?.find(
    (t) => t.in_code_tool_id === SEARCH_TOOL_ID
  );
  const imageGenTool = availableTools?.find(
    (t) => t.in_code_tool_id === IMAGE_GENERATION_TOOL_ID
  );
  const webSearchTool = availableTools?.find(
    (t) => t.in_code_tool_id === WEB_SEARCH_TOOL_ID
  );
  const openURLTool = availableTools?.find(
    (t) => t.in_code_tool_id === OPEN_URL_TOOL_ID
  );
  const codeInterpreterTool = availableTools?.find(
    (t) => t.in_code_tool_id === PYTHON_TOOL_ID
  );
  const codingAgentTool = availableTools?.find(
    (t) => t.in_code_tool_id === CODING_AGENT_TOOL_ID
  );
  const isImageGenerationAvailable = !!imageGenTool;
  const imageGenerationDisabledTooltip = isImageGenerationAvailable
    ? undefined
    : "Image generation requires a configured model. If you have access, set one up under Settings > Image Generation, or ask an admin.";

  // Group MCP server tools from availableTools by server ID
  const mcpServersWithTools = mcpServers.map((server) => {
    const serverTools: MCPTool[] = (availableTools || [])
      .filter((tool) => tool.mcp_server_id === server.id)
      .map((tool) => ({
        id: tool.id.toString(),
        icon: getActionIcon(server.server_url, server.name),
        name: tool.display_name || tool.name,
        description: tool.description,
        isAvailable: true,
        isEnabled: tool.enabled,
      }));

    return { server, tools: serverTools, isLoading: false };
  });

  const initialValues = {
    // General
    icon_name: existingAgent?.icon_name ?? null,
    uploaded_image_id: existingAgent?.uploaded_image_id ?? null,
    remove_image: false,
    name: existingAgent?.name ?? selectedTemplate?.name ?? "",
    description:
      existingAgent?.description ?? selectedTemplate?.description ?? "",

    // Prompts
    instructions:
      existingAgent?.system_prompt ?? selectedTemplate?.system_prompt ?? "",
    starter_messages: Array.from(
      { length: STARTER_MESSAGES_EXAMPLES.length },
      (_, i) =>
        existingAgent?.starter_messages?.[i]?.message ??
        selectedTemplate?.starter_messages?.[i] ??
        ""
    ),

    // Knowledge - enabled if the agent has the internal search tool attached
    // or any knowledge sources attached.
    enable_knowledge:
      (existingAgent?.tools?.some(
        (tool) => tool.in_code_tool_id === SEARCH_TOOL_ID
      ) ??
        false) ||
      (existingAgent?.document_sets?.length ?? 0) > 0 ||
      (existingAgent?.hierarchy_nodes?.length ?? 0) > 0 ||
      (existingAgent?.attached_documents?.length ?? 0) > 0 ||
      (existingAgent?.user_file_ids?.length ?? 0) > 0 ||
      Boolean(
        selectedTemplate?.recommended_tools?.includes("enable_knowledge")
      ),
    document_set_ids: existingAgent?.document_sets?.map((ds) => ds.id) ?? [],
    // Individual document IDs from hierarchy browsing
    document_ids: existingAgent?.attached_documents?.map((doc) => doc.id) ?? [],
    // Hierarchy node IDs (folders/spaces/channels) for scoped search
    hierarchy_node_ids:
      existingAgent?.hierarchy_nodes?.map((node) => node.id) ?? [],
    user_file_ids: existingAgent?.user_file_ids ?? [],
    // Selected sources for the new knowledge UI - derived from document sets
    selected_sources: [] as ValidSources[],

    // Advanced
    default_model_configuration_id:
      existingAgent?.default_model_configuration_id ?? null,
    knowledge_cutoff_date: existingAgent?.search_start_date
      ? new Date(existingAgent.search_start_date)
      : null,
    replace_base_system_prompt:
      existingAgent?.replace_base_system_prompt ?? false,
    reminders: existingAgent?.task_prompt ?? "",
    // For new agents, default to false for optional tools to avoid
    // "Tool not available" errors when the tool isn't configured.
    // For existing agents, preserve the current tool configuration.
    image_generation:
      !!imageGenTool &&
      (existingAgent?.tools?.some(
        (tool) => tool.in_code_tool_id === IMAGE_GENERATION_TOOL_ID
      ) ??
        false),
    web_search:
      !!webSearchTool &&
      (existingAgent?.tools?.some(
        (tool) => tool.in_code_tool_id === WEB_SEARCH_TOOL_ID
      ) ??
        Boolean(selectedTemplate?.recommended_tools?.includes("web_search"))),
    open_url:
      !!openURLTool &&
      (existingAgent?.tools?.some(
        (tool) => tool.in_code_tool_id === OPEN_URL_TOOL_ID
      ) ??
        Boolean(selectedTemplate?.recommended_tools?.includes("open_url"))),
    code_interpreter:
      !!codeInterpreterTool &&
      (existingAgent?.tools?.some(
        (tool) => tool.in_code_tool_id === PYTHON_TOOL_ID
      ) ??
        Boolean(
          selectedTemplate?.recommended_tools?.includes("code_interpreter")
        )),
    coding_agent:
      !!codingAgentTool &&
      (existingAgent?.tools?.some(
        (tool) => tool.in_code_tool_id === CODING_AGENT_TOOL_ID
      ) ??
        false),
    // MCP servers - dynamically add fields for each server with nested tool fields
    ...Object.fromEntries(
      mcpServersWithTools.map(({ server, tools }) => {
        // Find all tools from existingAgent that belong to this MCP server
        const serverToolsFromAgent =
          existingAgent?.tools?.filter(
            (tool) => tool.mcp_server_id === server.id
          ) ?? [];

        // Build the tool field object with tool_{id} for ALL available tools
        const toolFields: Record<string, boolean> = {};
        tools.forEach((tool) => {
          // Set to true if this tool was enabled in existingAgent, false otherwise
          toolFields[`tool_${tool.id}`] = serverToolsFromAgent.some(
            (t) => t.id === Number(tool.id)
          );
        });

        return [
          `mcp_server_${server.id}`,
          {
            enabled: serverToolsFromAgent.length > 0, // Server is enabled if it has any tools
            ...toolFields, // Add individual tool states for ALL tools
          },
        ];
      })
    ),

    // OpenAPI tools - add a boolean field for each tool
    ...Object.fromEntries(
      openApiTools.map((openApiTool) => [
        `openapi_tool_${openApiTool.id}`,
        existingAgent?.tools?.some((t) => t.id === openApiTool.id) ?? false,
      ])
    ),

    // Sharing
    shared_user_ids: existingAgent?.users?.map((user) => user.id) ?? [],
    shared_group_ids: existingAgent?.groups ?? [],
    is_public: existingAgent?.is_public ?? false,
    // Full leveled share draft captured by the dialog before the agent
    // exists; applied via the share endpoint right after create
    shared_draft: null as ShareDraftState | null,
    label_ids: existingAgent?.labels?.map((l) => l.id) ?? [],
    is_featured: existingAgent?.is_featured ?? false,
  };

  const validationSchema = Yup.object().shape({
    // General
    icon_name: Yup.string().nullable(),
    remove_image: Yup.boolean().optional(),
    uploaded_image_id: Yup.string().nullable(),
    name: Yup.string().required("Agent name is required."),
    description: Yup.string()
      .max(
        MAX_CHARACTERS_AGENT_DESCRIPTION,
        `Description must be ${MAX_CHARACTERS_AGENT_DESCRIPTION} characters or less`
      )
      .optional(),

    // Prompts
    instructions: Yup.string().optional(),
    starter_messages: Yup.array().of(
      Yup.string().max(
        MAX_CHARACTERS_STARTER_MESSAGE,
        `Conversation starter must be ${MAX_CHARACTERS_STARTER_MESSAGE} characters or less`
      )
    ),

    // Knowledge
    enable_knowledge: Yup.boolean(),
    document_set_ids: Yup.array().of(Yup.number()),
    document_ids: Yup.array().of(Yup.string()),
    hierarchy_node_ids: Yup.array().of(Yup.number()),
    user_file_ids: Yup.array().of(Yup.string()),
    selected_sources: Yup.array().of(Yup.string()),

    // Advanced
    default_model_configuration_id: Yup.number().nullable().optional(),
    knowledge_cutoff_date: Yup.date()
      .nullable()
      .optional()
      .test(
        "knowledge-cutoff-date-not-in-future",
        "Knowledge cutoff date must be today or earlier.",
        (value) => !value || !isDateInFuture(value)
      ),
    replace_base_system_prompt: Yup.boolean(),
    reminders: Yup.string().optional(),

    // MCP servers - dynamically add validation for each server with nested tool validation
    ...Object.fromEntries(
      mcpServers.map((server) => [
        `mcp_server_${server.id}`,
        Yup.object(), // Allow any nested tool fields as booleans
      ])
    ),

    // OpenAPI tools - add boolean validation for each tool
    ...Object.fromEntries(
      openApiTools.map((openApiTool) => [
        `openapi_tool_${openApiTool.id}`,
        Yup.boolean(),
      ])
    ),
  });

  async function handleSubmit(values: typeof initialValues) {
    try {
      // Map conversation starters
      const starterMessages = values.starter_messages
        .filter((message: string) => message.trim() !== "")
        .map((message: string) => ({
          message: message,
          name: message,
        }));

      // Send null instead of empty array if no starter messages
      const finalAgentStarterMessages =
        starterMessages.length > 0 ? starterMessages : null;

      // Always look up tools in availableTools to ensure we can find all tools

      const toolIds = [];
      if (values.enable_knowledge) {
        if (vectorDbEnabled && searchTool) {
          toolIds.push(searchTool.id);
        }
      }
      if (values.image_generation && imageGenTool) {
        toolIds.push(imageGenTool.id);
      }
      if (values.web_search && webSearchTool) {
        toolIds.push(webSearchTool.id);
      }
      if (values.open_url && openURLTool) {
        toolIds.push(openURLTool.id);
      }
      if (values.code_interpreter && codeInterpreterTool) {
        toolIds.push(codeInterpreterTool.id);
      }
      if (values.coding_agent && codingAgentTool) {
        toolIds.push(codingAgentTool.id);
      }

      // Collect enabled MCP tool IDs
      mcpServers.forEach((server) => {
        const serverFieldName = `mcp_server_${server.id}`;
        const serverData = (values as any)[serverFieldName];

        if (
          serverData &&
          typeof serverData === "object" &&
          serverData.enabled
        ) {
          // Server is enabled, collect all enabled tools
          Object.keys(serverData).forEach((key) => {
            if (key.startsWith("tool_") && serverData[key] === true) {
              // Extract tool ID from key (e.g., "tool_123" -> 123)
              const toolId = parseInt(key.replace("tool_", ""), 10);
              if (!isNaN(toolId)) {
                toolIds.push(toolId);
              }
            }
          });
        }
      });

      // Collect enabled OpenAPI tool IDs
      openApiTools.forEach((openApiTool) => {
        const toolFieldName = `openapi_tool_${openApiTool.id}`;
        if ((values as any)[toolFieldName] === true) {
          toolIds.push(openApiTool.id);
        }
      });

      // Build submission data
      const submissionData: AgentUpsertParameters = {
        name: values.name,
        description: values.description,
        document_set_ids: values.enable_knowledge
          ? values.document_set_ids
          : [],
        // Sharing on saved agents is managed by the share dialog — omitting
        // the fields here keeps form saves from clobbering it. Creates carry
        // the draft share state captured before the agent existed.
        ...(existingAgent
          ? {}
          : {
              is_public: values.is_public,
              users: values.shared_user_ids,
              groups: values.shared_group_ids,
            }),
        default_model_configuration_id:
          (values as any).default_model_configuration_id ?? null,
        starter_messages: finalAgentStarterMessages,
        tool_ids: toolIds,
        // uploaded_image: null, // Already uploaded separately
        remove_image: values.remove_image ?? false,
        uploaded_image_id: values.uploaded_image_id,
        icon_name: values.icon_name,
        search_start_date: values.knowledge_cutoff_date || null,
        label_ids: values.label_ids,
        is_featured: values.is_featured,
        // display_priority: ...,

        user_file_ids: values.enable_knowledge ? values.user_file_ids : [],
        hierarchy_node_ids: values.enable_knowledge
          ? values.hierarchy_node_ids
          : [],
        document_ids: values.enable_knowledge ? values.document_ids : [],

        system_prompt: values.instructions,
        replace_base_system_prompt: values.replace_base_system_prompt,
        task_prompt: values.reminders || "",
        datetime_aware: existingAgent ? existingAgent.datetime_aware : false,
      };

      // Call API
      let personaResponse;
      if (existingAgent) {
        personaResponse = await updateAgent(existingAgent.id, submissionData);
      } else {
        personaResponse = await createAgent(submissionData);
      }

      // Handle response
      if (!personaResponse || !personaResponse.ok) {
        const prefix = `Failed to ${existingAgent ? "update" : "create"} agent`;
        const detail = personaResponse
          ? await parseErrorDetail(personaResponse, "unknown error")
          : "no response received";
        toast.error(`${prefix} - ${detail}`);
        return;
      }

      // Success
      const agent = await personaResponse.json();

      // Apply the leveled share draft captured in the dialog before the
      // agent existed (the create payload only carries viewer-level ids)
      if (!existingAgent && values.shared_draft) {
        const draft = values.shared_draft;
        const shareError = await updateAgentShares(
          agent.id,
          {
            user_shares: draft.userShares.map((share) => ({
              user_id: share.user.id,
              permission: share.permission,
            })),
            group_shares: draft.groupShares.map((share) => ({
              group_id: share.group_id,
              permission: share.permission,
            })),
            is_public: draft.isPublic,
            public_permission: draft.publicPermission,
          },
          businessTier
        );
        if (shareError) {
          toast.error(`Agent created, but sharing failed: ${shareError}`);
        }
      }
      // Save agent workflow & schedule configuration
      try {
        await savePersonaWorkflow(agent.id, workflowDraft);
        setWorkflowOverride(null);
        setWorkflowDirty(false);
        await refreshWorkflow();
      } catch (wfErr) {
        toast.error(
          `Agent saved, but workflow configuration failed: ${
            wfErr instanceof Error ? wfErr.message : "unknown error"
          }`
        );
      }

      toast.success(
        `Agent "${agent.name}" ${
          existingAgent ? "updated" : "created"
        } successfully`
      );

      // Refresh agents list and the specific agent
      await refreshAgents();
      if (refreshAgent) {
        refreshAgent();
      }

      if (runAfterSaveRef.current) {
        runAfterSaveRef.current = false;
        try {
          await triggerWorkflowRun(agent.id);
          await refreshWorkflow();
          toast.success(`Started workflow run for "${agent.name}"`);
        } catch (runErr) {
          toast.error(
            `Saved agent, but failed to start run: ${
              runErr instanceof Error ? runErr.message : "unknown error"
            }`
          );
        }
        setActiveStep("workflow");
        setWorkflowSubTab("runs");
        if (!existingAgent) {
          router.push(
            `/app/agents/edit/${agent.id}?step=workflow&subtab=runs` as Route
          );
        }
        return;
      }

      if (activeStep === "workflow" || selectedTemplate) {
        if (!existingAgent) {
          router.push(
            `/app/agents/edit/${agent.id}?step=workflow` as Route
          );
        }
        return;
      }

      // Immediately start a chat with this agent.
      appRouter({ agentId: agent.id });
    } catch (error) {
      console.error("Submit error:", error);
      toast.error(`An error occurred: ${error}`);
    }
  }

  // Delete agent handler
  async function handleDeleteAgent() {
    if (!existingAgent) return;

    try {
      await deleteAgent(existingAgent.id);
      toast.success("Agent deleted successfully");
      deleteAgentModal.toggle(false);
      await refreshAgents();
      router.push("/app/agents");
    } catch (e) {
      console.error("Delete agent error:", e);
      toast.error(
        `Failed to delete agent: ${
          e instanceof Error ? e.message : "Unknown error"
        }`
      );
    }
  }

  // FilePickerPopover callbacks for Knowledge section
  function handlePickRecentFile(
    file: ProjectFile,
    currentFileIds: string[],
    setFieldValue: (field: string, value: unknown) => void
  ) {
    if (!currentFileIds.includes(file.id)) {
      setFieldValue("user_file_ids", [...currentFileIds, file.id]);
    }
  }

  function handleUnpickRecentFile(
    file: ProjectFile,
    currentFileIds: string[],
    setFieldValue: (field: string, value: unknown) => void
  ) {
    setFieldValue(
      "user_file_ids",
      currentFileIds.filter((id) => id !== file.id)
    );
  }

  function handleFileClick(file: ProjectFile) {
    setPresentingDocument({
      document_id: `project_file__${file.file_id}`,
      semantic_identifier: file.name,
    });
  }

  async function handleUploadChange(
    e: React.ChangeEvent<HTMLInputElement>,
    currentFileIds: string[],
    setFieldValue: (field: string, value: unknown) => void
  ) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      let selectedIds = [...(currentFileIds || [])];
      const optimistic = await beginUpload(
        Array.from(files),
        null,
        (result) => {
          const uploadedFiles = result.user_files || [];
          if (uploadedFiles.length === 0) return;
          const tempToFinal = new Map(
            uploadedFiles
              .filter((f) => f.temp_id)
              .map((f) => [f.temp_id as string, f.id])
          );
          const replaced = (selectedIds || []).map(
            (id: string) => tempToFinal.get(id) ?? id
          );
          selectedIds = replaced;
          setFieldValue("user_file_ids", replaced);
        }
      );
      if (optimistic) {
        const optimisticIds = optimistic.map((f) => f.id);
        selectedIds = [...selectedIds, ...optimisticIds];
        setFieldValue("user_file_ids", selectedIds);
      }
    } catch (error) {
      console.error("Upload error:", error);
    }
  }

  // Wait for async tool data before rendering the form. Formik captures
  // initialValues on mount — if tools haven't loaded yet, the initial values
  // won't include MCP tool fields. Later, toggling those fields would make
  // the form permanently dirty since they have no baseline to compare against.
  if (isToolsLoading || isMcpLoading || isOpenApiLoading) {
    return null;
  }

  return (
    <>
      <div
        data-testid="AgentsEditorPage/container"
        aria-label="Agents Editor Page"
        className="h-full w-full"
      >
        <Formik
          initialValues={initialValues}
          enableReinitialize={!existingAgent && Boolean(selectedTemplate)}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
          validateOnChange
          validateOnBlur
          validateOnMount
          initialTouched={{
            description:
              initialValues.description.length >
              MAX_CHARACTERS_AGENT_DESCRIPTION,
            starter_messages: initialValues.starter_messages.map(
              (msg) => msg.length > MAX_CHARACTERS_STARTER_MESSAGE
            ) as unknown as boolean,
          }}
          initialStatus={{ warnings: {} }}
        >
          {({
            isSubmitting,
            isValid,
            dirty,
            values,
            setFieldValue,
            submitForm,
          }) => {
            const hasChanges = dirty || workflowDirty || Boolean(selectedTemplate);
            const activeStepIdx = BUILDER_STEPS.findIndex(
              (s) => s.id === activeStep
            );
            const fileStatusMap = new Map(
              allRecentFiles.map((f) => [f.id, f.status])
            );

            const hasUploadingFiles = values.user_file_ids.some(
              (fileId: string) => {
                const status = fileStatusMap.get(fileId);
                if (status === undefined) {
                  return fileId.startsWith("temp_");
                }
                return status === UserFileStatus.UPLOADING;
              }
            );

            const hasProcessingFiles = values.user_file_ids.some(
              (fileId: string) =>
                fileStatusMap.get(fileId) === UserFileStatus.PROCESSING
            );
            // Saved agents report their status (group ownership counts as
            // shared); unsaved ones derive it from the draft form state.
            const sharingStatus: PersonaSharingStatus = existingAgent
              ? existingAgent.sharing_status
              : values.is_public
                ? "PUBLIC"
                : values.shared_user_ids.length > 0 ||
                    values.shared_group_ids.length > 0
                  ? "SHARED"
                  : "PRIVATE";
            const shareStatusIcon =
              sharingStatus === "PRIVATE"
                ? SvgLock
                : sharingStatus === "SHARED"
                  ? SvgUsers
                  : SvgOrganization;

            return (
              <>
                <FormWarningsEffect />

                <userFilesModal.Provider>
                  <UserFilesModal
                    title="User Files"
                    description="All files selected for this agent"
                    recentFiles={values.user_file_ids
                      .map((userFileId: string) => {
                        const rf = allRecentFiles.find(
                          (f) => f.id === userFileId
                        );
                        if (rf) return rf;
                        return {
                          id: userFileId,
                          name: `File ${userFileId.slice(0, 8)}`,
                          status: UserFileStatus.COMPLETED,
                          file_id: userFileId,
                          created_at: new Date().toISOString(),
                          project_id: null,
                          user_id: null,
                          file_type: "",
                          last_accessed_at: new Date().toISOString(),
                          chat_file_type: "file" as const,
                        } as unknown as ProjectFile;
                      })
                      .filter((f): f is ProjectFile => f !== null)}
                    selectedFileIds={values.user_file_ids}
                    onPickRecent={(file: ProjectFile) => {
                      if (!values.user_file_ids.includes(file.id)) {
                        setFieldValue("user_file_ids", [
                          ...values.user_file_ids,
                          file.id,
                        ]);
                      }
                    }}
                    onUnpickRecent={(file: ProjectFile) => {
                      setFieldValue(
                        "user_file_ids",
                        values.user_file_ids.filter((id) => id !== file.id)
                      );
                    }}
                    onView={(file: ProjectFile) => {
                      setPresentingDocument({
                        document_id: `project_file__${file.file_id}`,
                        semantic_identifier: file.name,
                      });
                    }}
                  />
                </userFilesModal.Provider>

                <shareAgentModal.Provider>
                  <ShareAgentModal
                    agentId={existingAgent?.id}
                    draftShares={values.shared_draft}
                    onDraftSave={(draft) => {
                      // Saved agents persist sharing inside the dialog; the
                      // draft only exists for agents not yet created and is
                      // applied via the share endpoint right after create.
                      setFieldValue("shared_draft", draft);
                      setFieldValue(
                        "shared_user_ids",
                        draft.userShares.map((share) => share.user.id)
                      );
                      setFieldValue(
                        "shared_group_ids",
                        draft.groupShares.map((share) => share.group_id)
                      );
                      setFieldValue("is_public", draft.isPublic);
                      shareAgentModal.toggle(false);
                    }}
                  />
                </shareAgentModal.Provider>
                <deleteAgentModal.Provider>
                  {deleteAgentModal.isOpen && (
                    <ConfirmationModalLayout
                      icon={SvgTrash}
                      title="Delete Agent"
                      submit={
                        <Button variant="danger" onClick={handleDeleteAgent}>
                          Delete Agent
                        </Button>
                      }
                      onClose={() => deleteAgentModal.toggle(false)}
                    >
                      <GeneralLayouts.Section alignItems="start" gap={0.5}>
                        <Text>
                          Anyone using this agent will no longer be able to
                          access it. Deletion cannot be undone.
                        </Text>
                        <Text>Are you sure you want to delete this agent?</Text>
                      </GeneralLayouts.Section>
                    </ConfirmationModalLayout>
                  )}
                </deleteAgentModal.Provider>

                <Form className="h-full w-full">
                  <SettingsLayouts.Root>
                    <SettingsLayouts.Header
                      icon={SvgOnyxOctagon}
                      title={existingAgent ? "Edit Agent" : "Create Agent"}
                      description={
                        selectedTemplate
                          ? `Template: ${selectedTemplate.name} · ${selectedTemplate.department}`
                          : undefined
                      }
                      rightChildren={
                        <div className="flex gap-2">
                          <Button
                            prominence="secondary"
                            type="button"
                            onClick={() => router.back()}
                          >
                            Cancel
                          </Button>
                          <Tooltip
                            tooltip={
                              isSubmitting
                                ? "Saving changes..."
                                : !isValid
                                  ? "Please fix the errors in the form before saving."
                                  : !hasChanges
                                    ? "No changes have been made."
                                    : hasUploadingFiles
                                      ? "Please wait for files to finish uploading."
                                      : undefined
                            }
                            side="bottom"
                          >
                            <Button
                              disabled={
                                isSubmitting ||
                                !isValid ||
                                !hasChanges ||
                                hasUploadingFiles
                              }
                              type="submit"
                            >
                              {existingAgent ? "Save" : "Create"}
                            </Button>
                          </Tooltip>
                        </div>
                      }
                      backButton
                      divider
                    />

                    {/* Agent Form Content with 5-Step Vertical Stepper */}
                    <SettingsLayouts.Body>
                      {selectedTemplate && (
                        <div className="mb-4 rounded-16 border border-[#4285F4]/30 bg-gradient-to-r from-[#4285F4]/10 via-[#9B72CB]/10 to-[#D96570]/10 px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 text-xs text-text-04">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4285F4] to-[#9B72CB] text-white shadow-xs">
                              <Sparkles className="h-3.5 w-3.5" />
                            </span>
                            <span>
                              Pre-filled from{" "}
                              <strong>{selectedTemplate.name}</strong> (
                              {selectedTemplate.department}). Review identity,
                              add your knowledge, and adjust the workflow or
                              schedule.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveStep("workflow")}
                            className="shrink-0 rounded-full bg-background-neutral-00/90 border border-[#4285F4]/30 px-3 py-1 text-xs font-semibold text-[#1A73E8] dark:text-[#8AB4F8] hover:bg-background-neutral-00 transition-colors cursor-pointer"
                          >
                            Jump to Workflow →
                          </button>
                        </div>
                      )}

                      {/* Google Gemini-style Vibrant Gem Studio Hero */}
                      {(() => {
                        const activeBuilderStep =
                          BUILDER_STEPS[activeStepIdx] ?? BUILDER_STEPS[0];
                        const enabledActionCount = [
                          values.image_generation,
                          values.web_search,
                          values.open_url,
                          values.code_interpreter,
                          values.coding_agent,
                        ].filter(Boolean).length;
                        const stepProgressPct = Math.round(
                          ((activeStepIdx + 1) / BUILDER_STEPS.length) * 100
                        );

                        return (
                          <div className="relative mb-6 overflow-hidden rounded-2xl border border-[#4285F4]/25 bg-gradient-to-br from-[#4285F4]/10 via-[#9B72CB]/8 to-[#D96570]/10 p-4 sm:p-5 shadow-[0_14px_40px_-18px_rgba(66,133,244,0.32)]">
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-gradient-to-br from-[#4285F4]/25 via-[#9B72CB]/20 to-transparent blur-2xl"
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-gradient-to-tr from-[#06B6D4]/20 via-[#10B981]/15 to-transparent blur-2xl"
                            />

                            <div className="relative flex flex-col gap-4">
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div className="relative shrink-0 rounded-2xl p-[2px] bg-gradient-to-br from-[#4285F4] via-[#9B72CB] to-[#D96570] shadow-[0_8px_22px_-6px_rgba(155,114,203,0.5)]">
                                    <div className="flex h-13 w-13 items-center justify-center rounded-[14px] bg-background-neutral-00">
                                      <CustomAgentAvatar
                                        size={34}
                                        src={
                                          values.uploaded_image_id &&
                                          existingAgent?.id != null
                                            ? buildAgentAvatarUrl(
                                                existingAgent.id
                                              )
                                            : undefined
                                        }
                                        iconName={values.icon_name ?? undefined}
                                        name={values.name || "Gem Agent"}
                                      />
                                    </div>
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#D96570] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-2xs">
                                        <Sparkles className="h-3 w-3" />
                                        Q.core Gem Studio
                                      </span>
                                      <span className="text-[11px] font-medium text-text-03">
                                        Step {activeStepIdx + 1} of{" "}
                                        {BUILDER_STEPS.length} ·{" "}
                                        {activeBuilderStep?.title}
                                      </span>
                                    </div>
                                    <h2 className="mt-1 truncate text-base sm:text-lg font-bold tracking-tight text-text-05">
                                      {values.name?.trim() ||
                                        (existingAgent
                                          ? "Customize your AI Gem"
                                          : "Design a custom AI Gem")}
                                    </h2>
                                    <p className="truncate text-xs text-text-03">
                                      {values.description?.trim() ||
                                        "Shape personality, connect knowledge & tools, and automate workflows."}
                                    </p>
                                  </div>
                                </div>

                                {/* Live capability pills */}
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                      values.enable_knowledge
                                        ? "border-[#10B981]/35 bg-[#10B981]/12 text-[#0F9D58] dark:text-[#6EE7B7]"
                                        : "border-border-01 bg-background-neutral-00/75 text-text-03"
                                    )}
                                  >
                                    <BookOpen className="h-3 w-3" />
                                    Knowledge{" "}
                                    {values.enable_knowledge ? "On" : "Off"}
                                  </span>
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                      enabledActionCount > 0
                                        ? "border-[#9B72CB]/35 bg-[#9B72CB]/12 text-[#7C3AED] dark:text-[#D8B4FE]"
                                        : "border-border-01 bg-background-neutral-00/75 text-text-03"
                                    )}
                                  >
                                    <Wrench className="h-3 w-3" />
                                    {enabledActionCount} Action
                                    {enabledActionCount === 1 ? "" : "s"}
                                  </span>
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                      workflowDraft.schedule_enabled
                                        ? "border-[#0EA5E9]/35 bg-[#0EA5E9]/12 text-[#0284C7] dark:text-[#7DD3FC]"
                                        : "border-border-01 bg-background-neutral-00/75 text-text-03"
                                    )}
                                  >
                                    <Workflow className="h-3 w-3" />
                                    {workflowDraft.schedule_enabled
                                      ? "Scheduled"
                                      : "On-demand"}
                                  </span>
                                </div>
                              </div>

                              {/* Quick-start Gem Preset Strip */}
                              {!existingAgent && !selectedTemplate && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border-01/50">
                                  <span className="text-[11px] font-semibold text-text-03 mr-1">
                                    Quick-start Gem:
                                  </span>
                                  {GEMINI_STUDIO_PRESETS.map((preset) => (
                                    <button
                                      key={preset.id}
                                      type="button"
                                      onClick={() => {
                                        setFieldValue("name", preset.name);
                                        setFieldValue(
                                          "description",
                                          preset.description
                                        );
                                        setFieldValue(
                                          "instructions",
                                          preset.instructions
                                        );
                                        const filledStarters = Array.from(
                                          {
                                            length:
                                              STARTER_MESSAGES_EXAMPLES.length,
                                          },
                                          (_, i) => preset.starters[i] ?? ""
                                        );
                                        setFieldValue(
                                          "starter_messages",
                                          filledStarters
                                        );
                                        if (preset.enableKnowledge) {
                                          setFieldValue(
                                            "enable_knowledge",
                                            true
                                          );
                                        }
                                        if (
                                          preset.tools.code_interpreter &&
                                          codeInterpreterTool
                                        ) {
                                          setFieldValue(
                                            "code_interpreter",
                                            true
                                          );
                                        }
                                        if (
                                          preset.tools.web_search &&
                                          webSearchTool
                                        ) {
                                          setFieldValue("web_search", true);
                                        }
                                        if (
                                          preset.tools.open_url &&
                                          openURLTool
                                        ) {
                                          setFieldValue("open_url", true);
                                        }
                                        if (
                                          preset.tools.image_generation &&
                                          isImageGenerationAvailable
                                        ) {
                                          setFieldValue(
                                            "image_generation",
                                            true
                                          );
                                        }
                                        toast.success(
                                          `Loaded "${preset.label}" starter`
                                        );
                                      }}
                                      className={cn(
                                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                                        preset.pillTint
                                      )}
                                      title={preset.tagline}
                                    >
                                      <span
                                        className={cn(
                                          "h-2 w-2 rounded-full bg-gradient-to-r",
                                          preset.gradient
                                        )}
                                      />
                                      <span>{preset.label}</span>
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Step progress ribbon */}
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-background-neutral-00/80 border border-border-01/40">
                                <div
                                  className={cn(
                                    "h-full rounded-full bg-gradient-to-r transition-all duration-300",
                                    activeBuilderStep?.gradient ??
                                      "from-[#4285F4] via-[#9B72CB] to-[#D96570]"
                                  )}
                                  style={{ width: `${stepProgressPct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
                        {/* Left 5-Step Vibrant Gem Stepper */}
                        <aside
                          aria-label="Agent builder steps"
                          className="w-full lg:w-64 shrink-0 flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0"
                        >
                          {BUILDER_STEPS.map((step, idx) => {
                            const isCurrent = activeStep === step.id;
                            const isCompleted =
                              idx < activeStepIdx ||
                              (existingAgent != null && !isCurrent);
                            const StepIcon = step.Icon;

                            return (
                              <button
                                key={step.id}
                                type="button"
                                onClick={() => setActiveStep(step.id)}
                                className={cn(
                                  "flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-all duration-200 shrink-0 lg:w-full border cursor-pointer",
                                  isCurrent
                                    ? `${step.activeBg} ${step.ring}`
                                    : "border-border-01/50 bg-background-neutral-00/60 hover:bg-background-tint-01 hover:border-border-01"
                                )}
                              >
                                <span
                                  className={cn(
                                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-semibold transition-all",
                                    isCurrent
                                      ? `bg-gradient-to-br ${step.gradient} text-white shadow-xs`
                                      : isCompleted
                                        ? "bg-[#10B981]/15 text-[#0F9D58] dark:text-[#6EE7B7] border border-[#10B981]/30"
                                        : "bg-background-tint-02 text-text-03"
                                  )}
                                >
                                  {isCompleted ? (
                                    <Check className="h-4 w-4 stroke-[2.5]" />
                                  ) : (
                                    <StepIcon className="h-4 w-4" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div
                                    className={cn(
                                      "text-xs font-semibold truncate",
                                      isCurrent
                                        ? "text-text-05"
                                        : "text-text-04"
                                    )}
                                  >
                                    {step.num}. {step.title}
                                  </div>
                                  <div className="text-[11px] text-text-03 truncate">
                                    {step.subtitle}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </aside>

                        {/* Right Step Content */}
                        <div className="flex-1 min-w-0 w-full flex flex-col gap-6">
                          {activeStep === "identity" && (
                            <div className="flex flex-col gap-5">
                              <div className="relative overflow-hidden rounded-2xl border border-border-01/80 bg-background-neutral-00/95 p-5 shadow-[0_14px_34px_-18px_rgba(66,133,244,0.22)]">
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#D96570]"
                                />
                                <GeneralLayouts.Section
                                  flexDirection="row"
                                  gap={2.5}
                                  alignItems="start"
                                >
                                  <GeneralLayouts.Section>
                                    <InputVertical withLabel="name" title="Name">
                                      <InputTypeInField
                                        name="name"
                                        placeholder="Name your Gem (e.g. Executive Data Analyst)"
                                      />
                                    </InputVertical>

                                    <InputVertical
                                      withLabel="description"
                                      title="Description"
                                      suffix="optional"
                                    >
                                      <InputTextAreaField
                                        name="description"
                                        placeholder="Describe what makes this Gem special and how it helps users..."
                                      />
                                    </InputVertical>
                                  </GeneralLayouts.Section>

                                  <GeneralLayouts.Section width="fit">
                                    <InputVertical
                                      withLabel="agent_avatar"
                                      title="Agent Avatar"
                                    >
                                      <AgentIconEditor
                                        existingAgent={existingAgent}
                                      />
                                    </InputVertical>
                                  </GeneralLayouts.Section>
                                </GeneralLayouts.Section>
                              </div>

                              <div className="relative overflow-hidden rounded-2xl border border-border-01/80 bg-background-neutral-00/95 p-5 shadow-[0_14px_34px_-18px_rgba(155,114,203,0.18)]">
                                <GeneralLayouts.Section>
                                  <InputVertical
                                    withLabel="instructions"
                                    title="Instructions"
                                    suffix="optional"
                                    description="Define persona, tone, reasoning style, and formatting expectations."
                                  >
                                    <InputTextAreaField
                                      name="instructions"
                                      placeholder="Think step by step and show reasoning for complex problems. Use specific examples. Emphasize action items, and use a clear executive tone."
                                    />
                                  </InputVertical>

                                  <InputVertical
                                    withLabel="starter_messages"
                                    title="Conversation Starters"
                                    description="Quick prompt pills shown when someone opens this Gem."
                                    suffix="optional"
                                  >
                                    <AgentStarterMessages />
                                  </InputVertical>
                                </GeneralLayouts.Section>
                              </div>
                            </div>
                          )}

                          {activeStep === "knowledge" && (
                      <AgentKnowledgePane
                        enableKnowledge={values.enable_knowledge}
                        onEnableKnowledgeChange={(enabled) =>
                          setFieldValue("enable_knowledge", enabled)
                        }
                        selectedSources={values.selected_sources}
                        onSourcesChange={(sources) =>
                          setFieldValue("selected_sources", sources)
                        }
                        documentSets={documentSets ?? []}
                        selectedDocumentSetIds={values.document_set_ids}
                        onDocumentSetIdsChange={(ids) =>
                          setFieldValue("document_set_ids", ids)
                        }
                        selectedDocumentIds={values.document_ids}
                        onDocumentIdsChange={(ids) =>
                          setFieldValue("document_ids", ids)
                        }
                        selectedFolderIds={values.hierarchy_node_ids}
                        onFolderIdsChange={(ids) =>
                          setFieldValue("hierarchy_node_ids", ids)
                        }
                        selectedFileIds={values.user_file_ids}
                        onFileIdsChange={(ids) =>
                          setFieldValue("user_file_ids", ids)
                        }
                        allRecentFiles={allRecentFiles}
                        onFileClick={handleFileClick}
                        onUploadChange={(e) =>
                          handleUploadChange(
                            e,
                            values.user_file_ids,
                            setFieldValue
                          )
                        }
                        hasProcessingFiles={hasProcessingFiles}
                        initialAttachedDocuments={
                          existingAgent?.attached_documents
                        }
                        initialHierarchyNodes={existingAgent?.hierarchy_nodes}
                        vectorDbEnabled={vectorDbEnabled}
                      />
                          )}

                          {activeStep === "deploy" && (
                      <GeneralLayouts.Section
                        gap={0.5}
                        alignItems="stretch"
                        height="auto"
                      >
                        <Content
                          title="Share Agent"
                          sizePreset="main-content"
                          variant="section"
                        />
                        <Card border="solid" rounding="lg">
                          <GeneralLayouts.Section>
                            <InputHorizontal
                              title="Share This Agent"
                              description="with other users, groups, or everyone in your organization."
                              center
                            >
                              <Button
                                prominence="secondary"
                                icon={shareStatusIcon}
                                onClick={() => shareAgentModal.toggle(true)}
                              >
                                Share
                              </Button>
                            </InputHorizontal>
                            {canUpdateFeaturedStatus && (
                              <>
                                <InputHorizontal
                                  withLabel="is_featured"
                                  title="Feature This Agent"
                                  description="Show this agent at the top of the explore agents list and automatically pin it to the sidebar for new users with access."
                                >
                                  <SwitchField name="is_featured" />
                                </InputHorizontal>
                                {values.is_featured &&
                                  sharingStatus === "PRIVATE" && (
                                    <MessageCard title="This agent is private to you and will only be featured for yourself." />
                                  )}
                                {values.is_featured &&
                                  existingAgent &&
                                  !existingAgent.is_listed && (
                                    <MessageCard
                                      variant="warning"
                                      title="This agent is unlisted and won't be shown in the featured list."
                                    />
                                  )}
                              </>
                            )}
                            <GeneralLayouts.Section
                              gap={0.25}
                              alignItems="stretch"
                            >
                              <InputChipField
                                chips={(allLabels ?? [])
                                  .filter((label) =>
                                    values.label_ids.includes(label.id)
                                  )
                                  .map((label) => ({
                                    id: String(label.id),
                                    label: label.name,
                                  }))}
                                onRemoveChip={(id) =>
                                  setFieldValue(
                                    "label_ids",
                                    values.label_ids.filter(
                                      (labelId) => labelId !== Number(id)
                                    )
                                  )
                                }
                                onAdd={(name) =>
                                  addAgentLabel(
                                    name,
                                    values.label_ids,
                                    setFieldValue
                                  )
                                }
                                value={labelInputValue}
                                onChange={setLabelInputValue}
                                placeholder="Add labels..."
                                icon={SvgTag}
                              />
                              <Text text03 secondaryBody>
                                Add labels and categories to help people better
                                discover this agent.
                              </Text>
                            </GeneralLayouts.Section>
                          </GeneralLayouts.Section>
                        </Card>
                      </GeneralLayouts.Section>
                          )}

                          {activeStep === "tools" && (
                      <SimpleCollapsible defaultOpen>
                        <SimpleCollapsible.Header
                          title="Actions & Superpowers"
                          description="Enable expressive tools and external connectors for your Gem."
                        />
                        <SimpleCollapsible.Content>
                          <GeneralLayouts.Section gap={0.75}>
                            <Disabled
                              disabled={!isImageGenerationAvailable}
                              tooltip={imageGenerationDisabledTooltip}
                            >
                              <div
                                className={cn(
                                  "rounded-2xl border p-0.5 transition-all",
                                  values.image_generation
                                    ? "border-[#EC4899]/40 bg-gradient-to-r from-[#EC4899]/10 via-[#9B72CB]/8 to-transparent shadow-[0_10px_24px_-16px_rgba(236,72,153,0.45)]"
                                    : "border-border-01 bg-background-neutral-00"
                                )}
                              >
                                <div className="flex items-center gap-3 px-3.5 py-2">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EC4899] to-[#9B72CB] text-white shadow-2xs">
                                    <Wand2 className="h-4 w-4" />
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <InputHorizontal
                                      withLabel="image_generation"
                                      title="Image Generation"
                                      description="Generate and manipulate images using AI-powered tools."
                                      disabled={!isImageGenerationAvailable}
                                    >
                                      <SwitchField
                                        name="image_generation"
                                        disabled={!isImageGenerationAvailable}
                                      />
                                    </InputHorizontal>
                                  </div>
                                </div>
                              </div>
                            </Disabled>

                            <Disabled disabled={!webSearchTool}>
                              <div
                                className={cn(
                                  "rounded-2xl border p-0.5 transition-all",
                                  values.web_search
                                    ? "border-[#4285F4]/40 bg-gradient-to-r from-[#4285F4]/10 via-[#06B6D4]/8 to-transparent shadow-[0_10px_24px_-16px_rgba(66,133,244,0.45)]"
                                    : "border-border-01 bg-background-neutral-00"
                                )}
                              >
                                <div className="flex items-center gap-3 px-3.5 py-2">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4285F4] to-[#06B6D4] text-white shadow-2xs">
                                    <Globe className="h-4 w-4" />
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <InputHorizontal
                                      withLabel="web_search"
                                      title="Web Search"
                                      description="Search the web for real-time information and up-to-date results."
                                      disabled={!webSearchTool}
                                    >
                                      <SwitchField
                                        name="web_search"
                                        disabled={!webSearchTool}
                                      />
                                    </InputHorizontal>
                                  </div>
                                </div>
                              </div>
                            </Disabled>

                            <Disabled disabled={!openURLTool}>
                              <div
                                className={cn(
                                  "rounded-2xl border p-0.5 transition-all",
                                  values.open_url
                                    ? "border-[#6366F1]/40 bg-gradient-to-r from-[#6366F1]/10 via-[#4285F4]/8 to-transparent shadow-[0_10px_24px_-16px_rgba(99,102,241,0.45)]"
                                    : "border-border-01 bg-background-neutral-00"
                                )}
                              >
                                <div className="flex items-center gap-3 px-3.5 py-2">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-white shadow-2xs">
                                    <Link2 className="h-4 w-4" />
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <InputHorizontal
                                      withLabel="open_url"
                                      title="Open URL"
                                      description="Fetch and read content from public web URLs."
                                      disabled={!openURLTool}
                                    >
                                      <SwitchField
                                        name="open_url"
                                        disabled={!openURLTool}
                                      />
                                    </InputHorizontal>
                                  </div>
                                </div>
                              </div>
                            </Disabled>

                            <Disabled disabled={!codeInterpreterTool}>
                              <div
                                className={cn(
                                  "rounded-2xl border p-0.5 transition-all",
                                  values.code_interpreter
                                    ? "border-[#10B981]/45 bg-gradient-to-r from-[#10B981]/12 via-[#06B6D4]/8 to-transparent shadow-[0_10px_24px_-16px_rgba(16,185,129,0.45)]"
                                    : "border-border-01 bg-background-neutral-00"
                                )}
                              >
                                <div className="flex items-center gap-3 px-3.5 py-2">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#10B981] to-[#0D9488] text-white shadow-2xs">
                                    <TerminalSquare className="h-4 w-4" />
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <InputHorizontal
                                      withLabel="code_interpreter"
                                      title="Code Interpreter & File Studio"
                                      description="Generate formatted Excel, Word, PowerPoint, PDF files, charts, and live HTML dashboards."
                                      disabled={!codeInterpreterTool}
                                    >
                                      <SwitchField
                                        name="code_interpreter"
                                        disabled={!codeInterpreterTool}
                                      />
                                    </InputHorizontal>
                                  </div>
                                </div>
                              </div>
                            </Disabled>

                            <Disabled disabled={!codingAgentTool}>
                              <div
                                className={cn(
                                  "rounded-2xl border p-0.5 transition-all",
                                  values.coding_agent
                                    ? "border-[#F59E0B]/40 bg-gradient-to-r from-[#F59E0B]/10 via-[#EA4335]/8 to-transparent shadow-[0_10px_24px_-16px_rgba(245,158,11,0.45)]"
                                    : "border-border-01 bg-background-neutral-00"
                                )}
                              >
                                <div className="flex items-center gap-3 px-3.5 py-2">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#EA580C] text-white shadow-2xs">
                                    <GitBranch className="h-4 w-4" />
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <InputHorizontal
                                      withLabel="coding_agent"
                                      title="Coding Agent"
                                      description="Investigate a GitHub repository and answer questions about its code."
                                      disabled={!codingAgentTool}
                                    >
                                      <SwitchField
                                        name="coding_agent"
                                        disabled={!codingAgentTool}
                                      />
                                    </InputHorizontal>
                                  </div>
                                </div>
                              </div>
                            </Disabled>

                            {/* Tools */}
                            <>
                              {/* render the divider if there is at least one mcp-server or open-api-tool */}
                              {(mcpServers.length > 0 ||
                                openApiTools.length > 0) && (
                                <Divider
                                  paddingPerpendicular="xs"
                                  paddingParallel="fit"
                                />
                              )}

                              {/* MCP tools */}
                              {mcpServersWithTools.length > 0 && (
                                <GeneralLayouts.Section gap={0.5}>
                                  {mcpServersWithTools.map(
                                    ({ server, tools, isLoading }) => (
                                      <MCPServerCard
                                        key={server.id}
                                        server={server}
                                        tools={tools}
                                        isLoading={isLoading}
                                      />
                                    )
                                  )}
                                </GeneralLayouts.Section>
                              )}

                              {/* OpenAPI tools */}
                              {openApiTools.length > 0 && (
                                <GeneralLayouts.Section gap={0.5}>
                                  {openApiTools.map((tool) => (
                                    <OpenApiToolCard
                                      key={tool.id}
                                      tool={tool}
                                    />
                                  ))}
                                </GeneralLayouts.Section>
                              )}
                            </>
                          </GeneralLayouts.Section>
                        </SimpleCollapsible.Content>
                      </SimpleCollapsible>
                          )}

                          {activeStep === "deploy" && (
                      <>
                      <SimpleCollapsible defaultOpen>
                        <SimpleCollapsible.Header
                          title="Advanced Options"
                          description="Fine-tune agent prompts and knowledge."
                        />
                        <SimpleCollapsible.Content>
                          <GeneralLayouts.Section>
                            <Card border="solid" rounding="lg">
                              <GeneralLayouts.Section>
                                <InputHorizontal
                                  withLabel="llm_model"
                                  title="Default Model"
                                  description="This model will be used by Onyx by default in your chats."
                                >
                                  <ModelSelector
                                    value={
                                      (values.default_model_configuration_id as
                                        | number
                                        | null) ?? null
                                    }
                                    onChange={(opt) =>
                                      setFieldValue(
                                        "default_model_configuration_id",
                                        opt.modelConfigurationId ?? null
                                      )
                                    }
                                    includeGlobalDefault
                                  />
                                </InputHorizontal>
                                <InputHorizontal
                                  withLabel="knowledge_cutoff_date"
                                  title="Knowledge Cutoff Date"
                                  suffix="optional"
                                  description="Documents with a last-updated date prior to this will be ignored."
                                >
                                  <InputDatePickerField
                                    name="knowledge_cutoff_date"
                                    maxDate={new Date()}
                                  />
                                </InputHorizontal>
                                <InputHorizontal
                                  withLabel="replace_base_system_prompt"
                                  title="Overwrite System Prompt"
                                  suffix="(Not Recommended)"
                                  description='Remove the base system prompt which includes useful instructions (e.g. "You can use Markdown tables"). This may affect response quality.'
                                >
                                  <SwitchField name="replace_base_system_prompt" />
                                </InputHorizontal>
                              </GeneralLayouts.Section>
                            </Card>

                            <GeneralLayouts.Section gap={0.25}>
                              <InputVertical
                                withLabel="reminders"
                                title="Reminders"
                                suffix="optional"
                              >
                                <InputTextAreaField
                                  name="reminders"
                                  placeholder="Remember, I want you to always format your response as a numbered list."
                                />
                              </InputVertical>
                              <Text text03 secondaryBody>
                                Append a brief reminder to the prompt messages.
                                Use this to remind the agent if you find that it
                                tends to forget certain instructions as the chat
                                progresses. This should be brief and not
                                interfere with the user messages.
                              </Text>
                            </GeneralLayouts.Section>
                          </GeneralLayouts.Section>
                        </SimpleCollapsible.Content>
                      </SimpleCollapsible>

                      {existingAgent && (
                        <>
                          <Divider
                            paddingParallel="fit"
                            paddingPerpendicular="fit"
                          />

                          <Card border="solid" rounding="lg">
                            <GeneralLayouts.Section>
                              {canUpdateFeaturedStatus && (
                                <InputHorizontal
                                  title={
                                    existingAgent.is_listed
                                      ? "Unlist This Agent"
                                      : "Relist This Agent"
                                  }
                                  description={
                                    existingAgent.is_listed
                                      ? "Unlisted agents don't appear in the explore agents list but remain accessible."
                                      : "Relisted agents appear in the explore agents list again."
                                  }
                                  center
                                >
                                  <Button
                                    prominence="tertiary"
                                    icon={
                                      existingAgent.is_listed
                                        ? SvgEyeOff
                                        : SvgEye
                                    }
                                    disabled={isTogglingListed}
                                    onClick={handleToggleListed}
                                  >
                                    {existingAgent.is_listed
                                      ? "Unlist Agent"
                                      : "Relist Agent"}
                                  </Button>
                                </InputHorizontal>
                              )}
                              <InputHorizontal
                                title="Delete This Agent"
                                description="Anyone using this agent will no longer be able to access it."
                                center
                              >
                                <Button
                                  variant="danger"
                                  prominence="secondary"
                                  onClick={() => deleteAgentModal.toggle(true)}
                                >
                                  Delete Agent
                                </Button>
                              </InputHorizontal>
                            </GeneralLayouts.Section>
                          </Card>
                        </>
                      )}
                      </>
                          )}

                          {activeStep === "workflow" && (
                            <AgentWorkflowStep
                              personaId={existingAgent?.id ?? null}
                              value={workflowDraft}
                              onChange={(next) => {
                                setWorkflowDraft(next);
                                setWorkflowDirty(true);
                              }}
                              recentRuns={existingWorkflow?.recent_runs ?? []}
                              documentSets={documentSets ?? []}
                              subTab={workflowSubTab}
                              onSubTabChange={setWorkflowSubTab}
                              isRunningNow={isRunningNow || isSubmitting}
                              onRefreshRuns={() => void refreshWorkflow()}
                              onRunNow={async () => {
                                if (!isValid) {
                                  toast.error(
                                    "Complete Identity (Agent name) before running."
                                  );
                                  setActiveStep("identity");
                                  return;
                                }
                                if (!existingAgent || dirty || workflowDirty) {
                                  runAfterSaveRef.current = true;
                                  await submitForm();
                                  return;
                                }
                                setIsRunningNow(true);
                                try {
                                  await triggerWorkflowRun(existingAgent.id);
                                  await refreshWorkflow();
                                  setWorkflowSubTab("runs");
                                  toast.success(
                                    `Started workflow run for "${existingAgent.name}"`
                                  );
                                } catch (err) {
                                  toast.error(
                                    err instanceof Error
                                      ? err.message
                                      : "Failed to run workflow"
                                  );
                                } finally {
                                  setIsRunningNow(false);
                                }
                              }}
                            />
                          )}

                          {/* Bottom Step Navigation Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 pb-16 border-t border-border-01/70">
                            <button
                              type="button"
                              disabled={activeStepIdx <= 0}
                              onClick={() => {
                                const prev = BUILDER_STEPS[activeStepIdx - 1];
                                if (prev) setActiveStep(prev.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-08 border border-border-01 bg-background-neutral-00 hover:bg-background-tint-01 px-3 py-1.5 text-xs font-medium text-text-04 disabled:opacity-40 transition-colors"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                              Previous step
                            </button>

                            <div className="flex items-center gap-2">
                              {activeStepIdx < BUILDER_STEPS.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next =
                                      BUILDER_STEPS[activeStepIdx + 1];
                                    if (next) setActiveStep(next.id);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4285F4] via-[#6366F1] to-[#9B72CB] hover:brightness-110 text-white px-4 py-2 text-xs font-semibold shadow-[0_8px_22px_-6px_rgba(66,133,244,0.5)] transition-all cursor-pointer"
                                >
                                  Next: {BUILDER_STEPS[activeStepIdx + 1]?.title}
                                  <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {activeStepIdx === BUILDER_STEPS.length - 1 && (
                                <button
                                  type="button"
                                  disabled={
                                    isSubmitting ||
                                    !isValid ||
                                    !hasChanges ||
                                    hasUploadingFiles
                                  }
                                  onClick={() => void submitForm()}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#D96570] hover:brightness-110 text-white px-5 py-2 text-xs font-semibold shadow-[0_8px_24px_-6px_rgba(155,114,203,0.55)] disabled:opacity-40 transition-all cursor-pointer"
                                >
                                  <Sparkles className="h-3.5 w-3.5" />
                                  {existingAgent
                                    ? "Save Agent & Workflow"
                                    : "Create Agent & Workflow"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </SettingsLayouts.Body>
                  </SettingsLayouts.Root>
                </Form>
              </>
            );
          }}
        </Formik>
      </div>
    </>
  );
}
