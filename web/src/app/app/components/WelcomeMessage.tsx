"use client";

import { FoldableLogo } from "@/lib/app/components";
import { Section } from "@opal/layouts";
import { Text } from "@opal/components";
import { SvgEyeClosed } from "@opal/icons";
import { useIncognito } from "@/providers/IncognitoProvider";
import { useTranslations } from "next-intl";
import {
  getRandomGreeting,
  GREETING_MESSAGES,
} from "@/lib/chat/greetingMessages";
import AgentAvatar from "@/refresh-components/avatars/AgentAvatar";
import { MinimalAgent } from "@/lib/agents/types";
import { useState, useEffect, useMemo, useSyncExternalStore } from "react";
import { useSettings } from "@/lib/settings/hooks";
import { useUser } from "@/providers/UserProvider";
import {
  BookOpen,
  Compass,
  CornerDownRight,
  FileText,
  GitBranch,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Layers,
  ListChecks,
  PenLine,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { VectorNotebookHero } from "@/components/InnerPageVectors";
import { cn } from "@opal/utils";

export interface WelcomeMessageProps {
  agent?: MinimalAgent;
  isDefaultAgent: boolean;
  onSelectPrompt?: (text: string) => void;
  connectedSourcesCount?: number;
}

interface KineticVerb {
  verb: string;
  gradient: string;
  prompt: string;
}

const BASE_VERBS: KineticVerb[] = [
  {
    verb: "research",
    gradient: "from-[#1A73E8] via-[#4F46E5] to-[#0284C7]",
    prompt: "Research and synthesize internal docs and web findings on ",
  },
  {
    verb: "draft",
    gradient: "from-[#7C3AED] via-[#A855F7] to-[#EC4899]",
    prompt: "Draft a crisp, structured document for ",
  },
  {
    verb: "uncover",
    gradient: "from-[#0D9488] via-[#059669] to-[#16A34A]",
    prompt: "Search our connected knowledge and uncover key answers about ",
  },
  {
    verb: "analyze",
    gradient: "from-[#2563EB] via-[#3B82F6] to-[#6366F1]",
    prompt: "Analyze key trends, risks, and tradeoffs for ",
  },
  {
    verb: "plan",
    gradient: "from-[#0891B2] via-[#0284C7] to-[#1D4ED8]",
    prompt: "Build a prioritized execution plan with milestones for ",
  },
];

const VISUAL_VERB: KineticVerb = {
  verb: "visualize",
  gradient: "from-[#EA580C] via-[#F59E0B] to-[#DB2777]",
  prompt: "Create a clean visual illustration or concept diagram for ",
};

const NOTEBOOK_INTENT_CARDS = [
  {
    id: "learn",
    title: "Explore & research deeply",
    badge: "Synthesis",
    icon: BookOpen,
    iconTint: "bg-[#E8F0FE] text-[#1A73E8] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8]",
    badgeTint: "bg-[#E8F0FE] text-[#1967D2] dark:bg-[#1A73E8]/20 dark:text-[#A8C7FA]",
    prompt:
      "Give me a grounded overview and key references across our workspace and web about ",
  },
  {
    id: "create",
    title: "Draft something clear & sharp",
    badge: "Drafting",
    icon: PenLine,
    iconTint: "bg-[#F3E8FD] text-[#8430CE] dark:bg-[#A142F4]/20 dark:text-[#D7AEFB]",
    badgeTint: "bg-[#F3E8FD] text-[#7627BB] dark:bg-[#A142F4]/20 dark:text-[#E9D5FF]",
    prompt:
      "Draft a well-structured document backed by internal context for ",
  },
  {
    id: "progress",
    title: "Turn threads into next steps",
    badge: "Execution",
    icon: Layers,
    iconTint: "bg-[#E6F4EA] text-[#137333] dark:bg-[#34A853]/20 dark:text-[#81C995]",
    badgeTint: "bg-[#E6F4EA] text-[#137333] dark:bg-[#34A853]/20 dark:text-[#C4EED0]",
    prompt:
      "Summarize open blockers, decisions, and prioritized next steps for ",
  },
];
const CARDS_ORDER_KEY = "qcore_notebook_cards_order";

const STUDIO_FORMATS = [
  {
    label: "Briefing Doc",
    icon: FileText,
    tint: "text-[#1A73E8]",
    prompt: "Create an executive briefing doc with citations summarizing ",
  },
  {
    label: "Knowledge Trace",
    icon: GitBranch,
    tint: "text-[#8430CE]",
    prompt:
      "Trace relationships, owners, and connected specs across our workspace for ",
  },
  {
    label: "Research Outline",
    icon: Compass,
    tint: "text-[#137333]",
    prompt: "Build a structured research outline comparing sources on ",
  },
  {
    label: "Action Checklist",
    icon: ListChecks,
    tint: "text-[#E37400]",
    prompt: "Extract prioritized action items and owners with source links for ",
  },
];

function getTimeOfDaySalutation(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Working late";
}

function resolveFirstName(
  personalName?: string | null,
  email?: string | null
): string | null {
  const cleanName = personalName?.trim();
  if (cleanName) {
    const first = cleanName.split(/\s+/)[0];
    if (first && first.toLowerCase() !== "anonymous") return first;
  }
  if (email) {
    const local = email.split("@")[0]?.split(/[._-]/)[0];
    if (
      local &&
      local.length > 1 &&
      !local.startsWith("__") &&
      local.toLowerCase() !== "anonymous"
    ) {
      return local.charAt(0).toUpperCase() + local.slice(1);
    }
  }
  return null;
}

export default function WelcomeMessage({
  agent,
  isDefaultAgent,
  onSelectPrompt,
  connectedSourcesCount = 0,
}: WelcomeMessageProps) {
  const settings = useSettings();
  const { user } = useUser();

  const t = useTranslations("chat.welcome");
  const { incognitoEnabled } = useIncognito();
  const [greeting, setGreeting] = useState(GREETING_MESSAGES[0]);
  const timeGreeting = useSyncExternalStore(
    () => () => {},
    () => getTimeOfDaySalutation(new Date().getHours()),
    () => "Hello"
  );
  const [verbIndex, setVerbIndex] = useState(0);
  const [verbPaused, setVerbPaused] = useState(false);
  const [cardOrder, setCardOrder] = useState<string[]>(
    NOTEBOOK_INTENT_CARDS.map((c) => c.id)
  );
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CARDS_ORDER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (
          Array.isArray(parsed) &&
          parsed.length === NOTEBOOK_INTENT_CARDS.length
        ) {
          setCardOrder(parsed);
        }
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const agentCapabilities = useMemo(() => {
    const tools = agent?.tools ?? [];
    const tokens = tools
      .map(
        (t) =>
          `${t.in_code_tool_id ?? ""} ${t.name ?? ""} ${t.display_name ?? ""}`.toLowerCase()
      )
      .join(" ");

    const caps: {
      key: string;
      label: string;
      icon: typeof Search;
      badgeClass: string;
      prompt: string;
    }[] = [];

    if (tokens.includes("search") && !tokens.includes("web_search")) {
      caps.push({
        key: "search",
        label: "Internal Search",
        icon: Search,
        badgeClass:
          "bg-[#E8F0FE] text-[#1967D2] border-[#D2E3FC] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8] dark:border-[#8AB4F8]/25",
        prompt: "Search internal workspace knowledge for ",
      });
    } else if (tokens.includes("search")) {
      caps.push({
        key: "search",
        label: "Knowledge Search",
        icon: Search,
        badgeClass:
          "bg-[#E8F0FE] text-[#1967D2] border-[#D2E3FC] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8] dark:border-[#8AB4F8]/25",
        prompt: "Search our workspace and trusted sources for ",
      });
    }
    if (
      tokens.includes("web") ||
      tokens.includes("internet") ||
      tokens.includes("open_url")
    ) {
      caps.push({
        key: "web",
        label: "Web Browse",
        icon: Globe,
        badgeClass:
          "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6] dark:bg-[#34A853]/20 dark:text-[#81C995] dark:border-[#81C995]/25",
        prompt: "Browse the live web and summarize latest updates on ",
      });
    }
    if (tokens.includes("image")) {
      caps.push({
        key: "image",
        label: "Image Studio",
        icon: ImageIcon,
        badgeClass:
          "bg-[#F3E8FD] text-[#8430CE] border-[#E9D5FF] dark:bg-[#A142F4]/20 dark:text-[#D7AEFB] dark:border-[#D7AEFB]/25",
        prompt: "Generate an editorial illustration showing ",
      });
    }
    if (tokens.includes("python") || tokens.includes("code")) {
      caps.push({
        key: "code",
        label: "Code Runner",
        icon: Terminal,
        badgeClass:
          "bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3] dark:bg-[#F9AB00]/20 dark:text-[#FDD663] dark:border-[#FDD663]/25",
        prompt: "Analyze and compute with Python for ",
      });
    }

    return caps;
  }, [agent?.tools]);

  const kineticVerbs = useMemo(() => {
    const hasImage = agentCapabilities.some((c) => c.key === "image");
    return hasImage
      ? [BASE_VERBS[0]!, VISUAL_VERB, ...BASE_VERBS.slice(1)]
      : BASE_VERBS;
  }, [agentCapabilities]);

  useEffect(() => {
    if (verbPaused || kineticVerbs.length <= 1) return;
    const timer = window.setInterval(() => {
      setVerbIndex((prev) => (prev + 1) % kineticVerbs.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [verbPaused, kineticVerbs.length]);

  const orderedCards = cardOrder
    .map((id) => NOTEBOOK_INTENT_CARDS.find((c) => c.id === id))
    .filter((c): c is (typeof NOTEBOOK_INTENT_CARDS)[number] => Boolean(c));

  const saveCardOrder = (next: string[]) => {
    setCardOrder(next);
    try {
      window.localStorage.setItem(CARDS_ORDER_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleDropCard = (targetId: string) => {
    if (!draggingCardId || draggingCardId === targetId) return;
    const next = [...cardOrder];
    const from = next.indexOf(draggingCardId);
    const to = next.indexOf(targetId);
    if (from === -1 || to === -1) return;
    next.splice(from, 1);
    next.splice(to, 0, draggingCardId);
    saveCardOrder(next);
    setDraggingCardId(null);
  };

  useEffect(() => {
    if (settings.enterprise?.custom_greeting_message) {
      setGreeting(settings.enterprise.custom_greeting_message);
    } else {
      setGreeting(getRandomGreeting());
    }
  }, [settings.enterprise?.custom_greeting_message]);

  if (incognitoEnabled) {
    return (
      <div data-testid="chat-intro" className="flex justify-center w-full">
        <Section
          data-testid="incognito-intro"
          flexDirection="column"
          alignItems="start"
          gap={0.5}
          width="fit"
        >
          <SvgEyeClosed size={32} className="text-text-04" />
          <Text as="p" dir="auto" font="heading-headline" color="text-05">
            {t("incognito.title")}
          </Text>
        </Section>
      </div>
    );
  }

  if (!isDefaultAgent && !agent) return null;

  const firstName = resolveFirstName(user?.personalization?.name, user?.email);
  const currentVerb = kineticVerbs[verbIndex % kineticVerbs.length]!;
  const customStarterMessages =
    !isDefaultAgent && agent?.starter_messages?.length
      ? agent.starter_messages.slice(0, 3)
      : null;

  return (
    <div
      data-testid="chat-intro"
      className="relative w-full flex flex-col gap-5 py-2"
    >
      {/* Top Studio Identity + Live Capabilities Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 dark:bg-background-neutral-00/90 backdrop-blur-md border border-[#DCE3EE] dark:border-border-01 px-3 py-1 shadow-[0_1px_4px_rgba(60,64,67,0.06)]">
            <motion.span
              aria-hidden="true"
              animate={{ rotate: [0, 12, -8, 12, 0], scale: [1, 1.12, 1] }}
              transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 3 }}
              className="inline-flex items-center justify-center text-[#1A73E8] dark:text-[#8AB4F8]"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </motion.span>
            <span className="text-xs font-semibold text-[#1F1F1F] dark:text-text-05">
              {isDefaultAgent
                ? `${settings.appName} Notebook`
                : agent?.name || "Agent Studio"}
            </span>
            {connectedSourcesCount > 0 && (
              <span className="rounded-full bg-[#E6F4EA] text-[#137333] dark:bg-[#34A853]/25 dark:text-[#C4EED0] px-2 py-0.5 text-[10px] font-semibold">
                {connectedSourcesCount} sources live
              </span>
            )}
          </div>

          {agentCapabilities.map((cap) => {
            const CapIcon = cap.icon;
            return (
              <button
                key={cap.key}
                type="button"
                onClick={() => onSelectPrompt?.(cap.prompt)}
                title={`Start a ${cap.label.toLowerCase()} prompt`}
                className={cn(
                  "hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all hover:scale-[1.03] cursor-pointer",
                  cap.badgeClass
                )}
              >
                <CapIcon className="h-3 w-3 shrink-0" />
                <span>{cap.label}</span>
              </button>
            );
          })}
        </div>

        {isDefaultAgent ? (
          <div data-testid="onyx-logo">
            <FoldableLogo folded size={32} />
          </div>
        ) : (
          agent && (
            <div
              data-testid="agent-name-display"
              className="flex items-center gap-2"
            >
              <AgentAvatar agent={agent} size={32} />
            </div>
          )
        )}
      </div>

      {/* Personalized Salutation + Kinetic Google Action Verb Headline */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="text-base sm:text-lg font-medium text-[#5F6368] dark:text-[#9AA0A6]">
              {timeGreeting}
              {firstName ? "," : ""}
            </span>
            {firstName && (
              <span className="text-base sm:text-lg font-semibold bg-gradient-to-r from-[#1A73E8] via-[#6366F1] to-[#9333EA] bg-clip-text text-transparent">
                {firstName}
              </span>
            )}
          </div>

          {settings.enterprise?.custom_greeting_message ? (
            <h1 className="text-3xl sm:text-[38px] font-semibold tracking-[-0.025em] text-text-05 leading-[1.15]">
              {greeting}
            </h1>
          ) : (
            <h1 className="text-3xl sm:text-[38px] font-semibold tracking-[-0.025em] text-[#1F1F1F] dark:text-text-05 leading-[1.18]">
              <span>What shall we </span>
              <button
                type="button"
                onClick={() => onSelectPrompt?.(currentVerb.prompt)}
                onMouseEnter={() => setVerbPaused(true)}
                onMouseLeave={() => setVerbPaused(false)}
                title="Click to start a prompt with this action"
                className="relative inline-flex items-baseline align-baseline cursor-pointer group focus:outline-hidden"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={currentVerb.verb}
                    initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -10, filter: "blur(3px)" }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      "inline-block bg-gradient-to-r bg-clip-text text-transparent font-bold",
                      currentVerb.gradient
                    )}
                  >
                    {currentVerb.verb}
                  </motion.span>
                </AnimatePresence>
                <span className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-gradient-to-r from-[#1A73E8]/35 via-[#8B5CF6]/45 to-[#EC4899]/35 group-hover:h-[3px] group-hover:from-[#1A73E8] group-hover:to-[#8B5CF6] transition-all" />
              </button>
              <span>
                {!isDefaultAgent && agent?.name
                  ? ` with ${agent.name}?`
                  : " today?"}
              </span>
            </h1>
          )}

          <p className="text-sm sm:text-[15px] text-text-03 leading-relaxed max-w-xl">
            {isDefaultAgent
              ? "Your connected workspace canvas to synthesize research, draft clearly, and trace answers across company knowledge."
              : agent?.description ||
                "Focused AI partner ready to query, reason, and synthesize across your authorized tools."}
          </p>
        </div>

        <div className="hidden md:block shrink-0">
          <VectorNotebookHero className="h-24 w-44" />
        </div>
      </div>

      {/* Material 3 Starter Action Cards (shown for BOTH Notebook & Specialized Agents) */}
      <div className="flex flex-col gap-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5F6368] dark:text-[#9AA0A6]">
            {customStarterMessages
              ? `Quick starts for ${agent?.name}`
              : "Pick an intention or start typing"}
          </span>
          {!customStarterMessages && (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-[11px] text-text-03">
                Drag cards to reorder
              </span>
              {cardOrder.join(",") !== "learn,create,progress" && (
                <button
                  type="button"
                  onClick={() => saveCardOrder(["learn", "create", "progress"])}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A73E8] hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
          )}
        </div>

        {customStarterMessages ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {customStarterMessages.map((starter, idx) => (
              <button
                key={`${starter.name}-${idx}`}
                type="button"
                onClick={() => onSelectPrompt?.(starter.message)}
                className="group text-left rounded-20 bg-white/85 hover:bg-white dark:bg-background-neutral-00/75 dark:hover:bg-background-neutral-00/95 backdrop-blur-xl border border-[#DCE3EE]/90 dark:border-border-01/90 hover:border-[#A8C7FA] p-4 flex flex-col justify-between gap-3 min-h-[104px] shadow-[0_6px_20px_-10px_rgba(60,64,67,0.12)] hover:shadow-[0_12px_28px_-10px_rgba(26,115,232,0.22)] transition-all cursor-pointer"
              >
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#E8F0FE] text-[#1967D2] dark:bg-[#1A73E8]/20 dark:text-[#A8C7FA] px-2.5 py-0.5 text-[10.5px] font-semibold">
                  <Sparkles className="h-2.5 w-2.5" />
                  {starter.name}
                </span>
                <div className="flex items-end justify-between gap-2 w-full">
                  <span className="text-[13px] font-medium text-text-05 line-clamp-2 leading-snug group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors">
                    {starter.message}
                  </span>
                  <CornerDownRight className="h-4 w-4 shrink-0 text-text-03 group-hover:text-[#1A73E8] group-hover:translate-x-0.5 transition-all" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {orderedCards.map((card) => {
              const CardIcon = card.icon;
              return (
                <motion.button
                  key={card.id}
                  layout
                  transition={{ type: "spring", stiffness: 380, damping: 28 }}
                  type="button"
                  draggable
                  onDragStart={() => setDraggingCardId(card.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCard(card.id)}
                  onDragEnd={() => setDraggingCardId(null)}
                  onClick={() => onSelectPrompt?.(card.prompt)}
                  className="group text-left rounded-20 bg-white/85 hover:bg-white dark:bg-background-neutral-00/75 dark:hover:bg-background-neutral-00/95 backdrop-blur-xl border border-[#DCE3EE]/90 dark:border-border-01/90 hover:border-[#A8C7FA] p-4 flex flex-col justify-between gap-3.5 min-h-[108px] shadow-[0_6px_20px_-10px_rgba(60,64,67,0.12)] hover:shadow-[0_12px_28px_-10px_rgba(26,115,232,0.22)] transition-all cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex h-7 w-7 items-center justify-center rounded-full",
                          card.iconTint
                        )}
                      >
                        <CardIcon className="h-3.5 w-3.5" />
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          card.badgeTint
                        )}
                      >
                        {card.badge}
                      </span>
                    </div>
                    <GripVertical className="h-3.5 w-3.5 text-text-03 opacity-40 group-hover:opacity-100" />
                  </div>
                  <div className="flex items-end justify-between gap-2 w-full">
                    <span className="text-[13.5px] font-medium text-text-05 leading-snug group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors">
                      {card.title}
                    </span>
                    <CornerDownRight className="h-4 w-4 shrink-0 text-text-03 group-hover:text-[#1A73E8] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* Quick Output Format Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6] mr-1">
            <Sparkles className="h-3 w-3 text-[#1A73E8] dark:text-[#8AB4F8]" />
            Studio formats
          </span>
          {STUDIO_FORMATS.map((fmt) => {
            const Icon = fmt.icon;
            return (
              <button
                key={fmt.label}
                type="button"
                onClick={() => onSelectPrompt?.(fmt.prompt)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/90 dark:bg-background-neutral-00/80 backdrop-blur-md border border-[#DCE3EE] dark:border-border-01/90 hover:border-[#A8C7FA] hover:bg-[#E8F0FE]/70 dark:hover:bg-[#1A73E8]/20 px-3 py-1 text-xs font-medium text-[#3C4043] dark:text-text-04 hover:text-[#1A73E8] dark:hover:text-white shadow-2xs transition-all cursor-pointer"
              >
                <Icon className={cn("h-3.5 w-3.5", fmt.tint)} />
                <span>{fmt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
