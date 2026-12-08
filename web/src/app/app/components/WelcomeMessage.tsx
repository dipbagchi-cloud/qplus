"use client";

import Logo from "@/refresh-components/Logo";
import {
  getRandomGreeting,
  GREETING_MESSAGES,
} from "@/lib/chat/greetingMessages";
import AgentAvatar from "@/refresh-components/avatars/AgentAvatar";
import { MinimalAgent } from "@/lib/agents/types";
import { useState, useEffect } from "react";
import { useSettings } from "@/lib/settings/hooks";
import { useUser } from "@/providers/UserProvider";
import { CornerDownRight, GripVertical, RotateCcw, Sparkles, FileText, GitBranch, ListChecks, Compass } from "lucide-react";
import { motion } from "motion/react";
import { VectorNotebookHero } from "@/components/InnerPageVectors";

export interface WelcomeMessageProps {
  agent?: MinimalAgent;
  isDefaultAgent: boolean;
  onSelectPrompt?: (text: string) => void;
  connectedSourcesCount?: number;
}

const NOTEBOOK_INTENT_CARDS = [
  {
    id: "learn",
    title: "Learn about a new topic",
    badge: "Synthesis",
    prompt: "Give me a grounded overview and key references across our workspace about ",
  },
  {
    id: "create",
    title: "Create something new",
    badge: "Drafting",
    prompt: "Draft a well-structured document backed by internal context for ",
  },
  {
    id: "progress",
    title: "Make progress on a project",
    badge: "Tracking",
    prompt: "Summarize open blockers, decisions, and next steps from Jira and Slack for ",
  },
];
const CARDS_ORDER_KEY = "qplus_notebook_cards_order";

const STUDIO_FORMATS = [
  {
    label: "Briefing Doc",
    icon: FileText,
    prompt: "Create an executive briefing doc with citations summarizing ",
  },
  {
    label: "Knowledge Trace",
    icon: GitBranch,
    prompt: "Trace relationships, owners, and connected specs across our Knowledge Graph for ",
  },
  {
    label: "Research Outline",
    icon: Compass,
    prompt: "Build a structured research outline comparing sources on ",
  },
  {
    label: "Action Checklist",
    icon: ListChecks,
    prompt: "Extract prioritized action items and owners with source links for ",
  },
];

export default function WelcomeMessage({
  agent,
  isDefaultAgent,
  onSelectPrompt,
  connectedSourcesCount = 0,
}: WelcomeMessageProps) {
  const settings = useSettings();
  const { user } = useUser();

  const [greeting, setGreeting] = useState(GREETING_MESSAGES[0]);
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

  if (!isDefaultAgent && !agent) return null;

  const firstName = user?.personalization?.name?.trim().split(/\s+/)[0];
  const headline = isDefaultAgent
    ? settings.enterprise?.custom_greeting_message
      ? greeting
      : firstName
        ? `Let's start your notebook, ${firstName}...`
        : "Let's start your notebook..."
    : agent!.name;

  return (
    <div
      data-testid="chat-intro"
      className="relative w-full flex flex-col gap-5 py-2"
    >
      {/* Top Notebook Wave & Brand Row (Gemini Notebook placement) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <motion.span
            aria-hidden="true"
            animate={{ rotate: [0, 14, -8, 12, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 4 }}
            className="text-3xl leading-none inline-block origin-bottom-right select-none"
          >
            👋
          </motion.span>
          <div className="inline-flex items-center gap-2 rounded-full bg-background-neutral-00 border border-border-01 px-3 py-1 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#343CED]" />
            <span className="text-xs font-semibold text-text-04">
              {isDefaultAgent
                ? `${settings.appName} Research Notebook`
                : "Specialized Agent Studio"}
            </span>
            {connectedSourcesCount > 0 && (
              <span className="rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold">
                {connectedSourcesCount} sources synced
              </span>
            )}
          </div>
        </div>

        {isDefaultAgent ? (
          <div data-testid="onyx-logo">
            <Logo folded size={32} />
          </div>
        ) : (
          agent && (
            <div data-testid="agent-name-display" className="flex items-center gap-2">
              <AgentAvatar agent={agent} size={32} />
            </div>
          )
        )}
      </div>

      {/* Editorial Headline + Live Animated Vector Illustration */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2 max-w-xl">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-05 leading-[1.12]">
            {headline}
          </h1>
          <p className="text-sm sm:text-base text-text-03 leading-relaxed">
            {isDefaultAgent
              ? "This is your AI thinking canvas to research, create, or make progress across connected company knowledge. Drag blocks to arrange your canvas or pick a prompt below."
              : agent?.description ||
                "Focused AI partner ready to query and synthesize your authorized knowledge sources."}
          </p>
        </div>
        <div className="hidden md:block shrink-0">
          <VectorNotebookHero className="h-24 w-44" />
        </div>
      </div>

      {/* Drag-and-Drop Reorderable Prompt Intent Blocks */}
      {isDefaultAgent && (
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-text-04">
              What would you like this notebook to help you do?
            </span>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-[11px] text-text-03">
                Drag cards to reorder
              </span>
              {cardOrder.join(",") !== "learn,create,progress" && (
                <button
                  type="button"
                  onClick={() => saveCardOrder(["learn", "create", "progress"])}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#343CED] hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {orderedCards.map((card) => (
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
                className="group text-left rounded-20 bg-background-neutral-00/75 hover:bg-background-neutral-00/95 backdrop-blur-xl border border-border-01/90 hover:border-[#343CED] p-4 flex flex-col justify-between gap-4 min-h-[108px] shadow-[0_8px_24px_-12px_rgba(10,10,10,0.1)] hover:shadow-[0_14px_30px_-12px_rgba(52,60,237,0.24)] transition-all cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="rounded-full bg-[#ECEEFF] text-[#343CED] dark:bg-[#23295E] dark:text-[#93A3FF] px-2 py-0.5 text-[10px] font-bold">
                    {card.badge}
                  </span>
                  <GripVertical className="h-3.5 w-3.5 text-text-03 opacity-45 group-hover:opacity-100" />
                </div>
                <div className="flex items-end justify-between gap-2 w-full">
                  <span className="text-sm font-medium text-text-05 leading-snug group-hover:text-[#343CED] dark:group-hover:text-[#8E96FF] transition-colors">
                    {card.title}
                  </span>
                  <CornerDownRight className="h-4 w-4 shrink-0 text-text-03 group-hover:text-[#343CED] dark:group-hover:text-[#D8FD49] group-hover:translate-x-0.5 transition-all" />
                </div>
              </motion.button>
            ))}
          </div>

          {/* Notebook Studio Output Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-text-03 mr-1">
              <Sparkles className="h-3 w-3 text-[#343CED] dark:text-[#D8FD49]" />
              Studio formats:
            </span>
            {STUDIO_FORMATS.map((fmt) => {
              const Icon = fmt.icon;
              return (
                <button
                  key={fmt.label}
                  type="button"
                  onClick={() => onSelectPrompt?.(fmt.prompt)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-background-neutral-00/80 backdrop-blur-md border border-border-01/90 hover:border-[#343CED] hover:bg-[#ECEEFF]/75 dark:hover:bg-[#23295E] px-3 py-1 text-xs font-medium text-text-04 hover:text-[#343CED] dark:hover:text-white shadow-2xs transition-all cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{fmt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
