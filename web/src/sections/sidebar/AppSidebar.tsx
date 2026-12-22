"use client";

import { useCallback, memo, useMemo, useState, useEffect, useRef } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  Activity,
  Bot,
  Cable,
  ChevronRight,
  Download,
  FolderOpen,
  FolderPlus,
  MessageSquarePlus,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Users,
} from "lucide-react";
import NewWorkspaceModal from "@/sections/modals/NewWorkspaceModal";
import { useWorkspaces } from "@/lib/workspaces/svc";
import useNotifications from "@/hooks/useNotifications";
import { usePathname, useRouter } from "next/navigation";
import { useSettings } from "@/lib/settings/hooks";
import { MinimalAgent } from "@/lib/agents/types";
import Text from "@/refresh-components/texts/Text";
import ChatButton from "@/sections/sidebar/ChatButton";
import AgentButton from "@/sections/sidebar/AgentButton";
import { DragEndEvent } from "@dnd-kit/core";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import {
  restrictToFirstScrollableAncestor,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import useChatSessions from "@/hooks/useChatSessions";
import { useProjects } from "@/lib/hooks/useProjects";
import {
  useAgents,
  useCurrentAgent,
  usePinnedAgents,
} from "@/lib/agents/hooks";
import ProjectFolderButton from "@/sections/sidebar/ProjectFolderButton";
import CreateProjectModal from "@/sections/modals/CreateProjectModal";
import UserFilesModal from "@/sections/modals/UserFilesModal";
import PreviewModal from "@/sections/modals/PreviewModal";
import type { ProjectFile } from "@/providers/ProjectsContext";
import type { MinimalOnyxDocument } from "@/lib/search/interfaces";
import { toast } from "@/hooks/useToast";
import { UserFileStatus } from "@/app/app/projects/projectsService";
import MoveCustomAgentChatModal from "@/sections/modals/MoveCustomAgentChatModal";
import { useProjectsContext } from "@/providers/ProjectsContext";
import { removeChatSessionFromProject } from "@/app/app/projects/projectsService";
import type { Project } from "@/app/app/projects/projectsService";
import { SidebarLayouts, useSidebarState } from "@opal/layouts";
import { renderAppLogo } from "@/sections/sidebar/SidebarWrapper";
import { useShowLogoWhenFolded } from "@/lib/sidebar/hooks";
import { Button as OpalButton } from "@opal/components";
import { cn } from "@opal/utils";
import { DRAG_TYPES, LOCAL_STORAGE_KEYS } from "@/lib/sidebar/constants";
import { PHFeatureFlag, usePHFeatureFlag } from "@/lib/analytics/hooks";
import {
  shouldShowMoveModal,
  showErrorNotification,
} from "@/lib/sidebar/utils";
import { handleMoveOperation } from "@/lib/sidebar/svc";
import { SidebarTab, Tooltip } from "@opal/components";
import { ChatSession } from "@/app/app/interfaces";
import { useUser } from "@/providers/UserProvider";
import useAppFocus from "@/hooks/useAppFocus";
import { useCreateModal } from "@/refresh-components/contexts/ModalContext";
import { useModalContext } from "@/components/context/ModalContext";
import {
  SvgDevKit,
  SvgFolderPlus,
  SvgMoreHorizontal,
  SvgOnyxOctagon,
} from "@opal/icons";
import SidebarTabSkeleton from "@/refresh-components/skeletons/SidebarTabSkeleton";
import BuildModeIntroBackground from "@/app/craft/components/IntroBackground";
import BuildModeIntroContent from "@/app/craft/components/IntroContent";
import { CRAFT_PATH } from "@/app/craft/v1/constants";
import { track, AnalyticsEvent } from "@/lib/analytics/utils";
import { motion, AnimatePresence } from "motion/react";
import { NotificationType } from "@/lib/notifications/interfaces";
import { dismissNotification } from "@/lib/notifications/api";
import AccountPopover from "@/sections/sidebar/AccountPopover";
import ChatSearchCommandMenu from "@/sections/sidebar/ChatSearchCommandMenu";
import { useQueryController } from "@/providers/QueryControllerProvider";

// Visible-agents = pinned-agents + current-agent (if current-agent not in pinned-agents)
// OR Visible-agents = pinned-agents (if current-agent in pinned-agents)
function buildVisibleAgents(
  pinnedAgents: MinimalAgent[],
  currentAgent: MinimalAgent | null
): [MinimalAgent[], boolean] {
  /* NOTE: The unified agent (id = 0) is not visible in the sidebar,
  so we filter it out. */
  if (!currentAgent)
    return [pinnedAgents.filter((agent) => agent.id !== 0), false];
  const currentAgentIsPinned = pinnedAgents.some(
    (pinnedAgent) => pinnedAgent.id === currentAgent.id
  );
  const visibleAgents = (
    currentAgentIsPinned ? pinnedAgents : [...pinnedAgents, currentAgent]
  ).filter((agent) => agent.id !== 0);

  return [visibleAgents, currentAgentIsPinned];
}

const SKELETON_WIDTHS_BASE = ["w-4/5", "w-4/5", "w-3/5"];

function shuffleWidths(): string[] {
  return [...SKELETON_WIDTHS_BASE].sort(() => Math.random() - 0.5);
}

interface RecentsSectionProps {
  chatSessions: ChatSession[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
}

function RecentsSection({
  chatSessions,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: RecentsSectionProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: DRAG_TYPES.RECENTS,
    data: {
      type: DRAG_TYPES.RECENTS,
    },
  });

  // Re-shuffle skeleton widths each time loaded session count changes
  const skeletonWidths = useMemo(shuffleWidths, [chatSessions.length]);

  // Sentinel ref for IntersectionObserver-based infinite scroll
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  useEffect(() => {
    if (!hasMore || isLoadingMore) return;

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMoreRef.current();
        }
      },
      { threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore]);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "transition-colors duration-200 rounded-08 h-full",
        isOver && "bg-background-tint-03"
      )}
    >
      <SidebarLayouts.Section title="Your Chats">
        {chatSessions.length === 0 ? (
          <Text as="p" text01 className="px-3">
            Try sending a message! Your chat history will appear here.
          </Text>
        ) : (
          <>
            {chatSessions.map((chatSession) => (
              <ChatButton
                key={chatSession.id}
                chatSession={chatSession}
                draggable
              />
            ))}
            {hasMore &&
              skeletonWidths.map((width, i) => (
                <div
                  key={i}
                  ref={i === 0 ? sentinelRef : undefined}
                  className={cn(
                    "transition-opacity duration-300",
                    isLoadingMore ? "opacity-100" : "opacity-40"
                  )}
                >
                  <SidebarTabSkeleton textWidth={width} />
                </div>
              ))}
          </>
        )}
      </SidebarLayouts.Section>
    </div>
  );
}

const AppSidebar = memo(function AppSidebarInner() {
  const { folded } = useSidebarState();
  const router = useRouter();
  const combinedSettingsData = useSettings();
  const { newTenantInfo, invitationInfo } = useModalContext();
  const pathname = usePathname();
  const { state: queryState, setAppMode, reset } = useQueryController();

  // Use SWR hooks for data fetching
  const {
    chatSessions,
    refreshChatSessions,
    isLoading: isLoadingChatSessions,
    hasMore,
    isLoadingMore,
    loadMore,
  } = useChatSessions();
  const {
    projects,
    refreshProjects,
    isLoading: isLoadingProjects,
  } = useProjects();
  const { isLoading: isLoadingAgents } = useAgents();
  const currentAgent = useCurrentAgent();
  const {
    pinnedAgents,
    updatePinnedAgents,
    isLoading: isLoadingPinnedAgents,
  } = usePinnedAgents();

  // Wait for ALL dynamic data before showing any sections
  const isLoadingDynamicContent =
    isLoadingChatSessions ||
    isLoadingProjects ||
    isLoadingAgents ||
    isLoadingPinnedAgents;

  // Still need some context for stateful operations
  const {
    refreshCurrentProjectDetails,
    currentProjectId,
    allRecentFiles,
    currentMessageFiles,
    setCurrentMessageFiles,
    beginUpload,
    deleteUserFile,
  } = useProjectsContext();
  const [previewLibraryFile, setPreviewLibraryFile] =
    useState<MinimalOnyxDocument | null>(null);

  // State for custom agent modal
  const [pendingMoveChatSession, setPendingMoveChatSession] =
    useState<ChatSession | null>(null);
  const [pendingMoveProjectId, setPendingMoveProjectId] = useState<
    number | null
  >(null);
  const [showMoveCustomAgentModal, setShowMoveCustomAgentModal] =
    useState(false);

  // Check if Onyx Craft is enabled via settings (backed by PostHog feature flag)
  // Only explicit true enables the feature; false or undefined = disabled
  const isOnyxCraftEnabled = combinedSettingsData?.onyx_craft_enabled === true;

  // Fetch notifications for build mode intro
  const { notifications, refresh: mutateNotifications } = useNotifications({
    enabled: isOnyxCraftEnabled,
  });

  // Find build_mode feature announcement notification (only if Onyx Craft is enabled)
  const buildModeNotification = isOnyxCraftEnabled
    ? notifications?.find(
        (n) =>
          n.notif_type === NotificationType.FEATURE_ANNOUNCEMENT &&
          n.additional_data?.feature === "build_mode" &&
          !n.dismissed
      )
    : undefined;

  // State for intro animation overlay
  const [showIntroAnimation, setShowIntroAnimation] = useState(false);
  // Track if auto-trigger has fired (prevents race condition during dismiss)
  const hasAutoTriggeredRef = useRef(false);

  // Auto-show intro once when there's an undismissed notification
  // Don't show if tenant/invitation modal is open (e.g., "join existing team" modal)
  // Gated by PostHog feature flag: if `craft-animation-disabled` is true (or
  // PostHog is unavailable), skip the auto-show entirely.
  const isCraftAnimationDisabled = usePHFeatureFlag(
    PHFeatureFlag.CRAFT_ANIMATION_DISABLED
  );
  const hasTenantModal = !!(newTenantInfo || invitationInfo);
  useEffect(() => {
    if (
      isOnyxCraftEnabled &&
      buildModeNotification &&
      !hasAutoTriggeredRef.current &&
      !hasTenantModal &&
      !isCraftAnimationDisabled
    ) {
      hasAutoTriggeredRef.current = true;
      setShowIntroAnimation(true);
    }
  }, [
    buildModeNotification,
    isOnyxCraftEnabled,
    hasTenantModal,
    isCraftAnimationDisabled,
  ]);

  // Dismiss the build mode notification
  const dismissBuildModeNotification = useCallback(async () => {
    if (!buildModeNotification) return;
    try {
      await dismissNotification(buildModeNotification.id);
      mutateNotifications();
    } catch (error) {
      console.error("Error dismissing notification:", error);
    }
  }, [buildModeNotification, mutateNotifications]);

  const [visibleAgents, currentAgentIsPinned] = useMemo(
    () => buildVisibleAgents(pinnedAgents, currentAgent),
    [pinnedAgents, currentAgent]
  );
  const visibleAgentIds = useMemo(
    () => visibleAgents.map((agent) => agent.id),
    [visibleAgents]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Handle agent drag and drop
  const handleAgentDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over) return;
      if (active.id === over.id) return;

      const activeIndex = visibleAgentIds.findIndex(
        (agentId) => agentId === active.id
      );
      const overIndex = visibleAgentIds.findIndex(
        (agentId) => agentId === over.id
      );

      let newPinnedAgents: MinimalAgent[];

      if (currentAgent && !currentAgentIsPinned) {
        // This is the case in which the user is dragging the UNPINNED agent and moving it to somewhere else in the list.
        // This is an indication that we WANT to pin this agent!
        if (activeIndex === visibleAgentIds.length - 1) {
          const pinnedWithCurrent = [...pinnedAgents, currentAgent];
          newPinnedAgents = arrayMove(
            pinnedWithCurrent,
            activeIndex,
            overIndex
          );
        } else {
          // Use visibleAgents to ensure the indices match with `visibleAgentIds`
          newPinnedAgents = arrayMove(visibleAgents, activeIndex, overIndex);
        }
      } else {
        // Use visibleAgents to ensure the indices match with `visibleAgentIds`
        newPinnedAgents = arrayMove(visibleAgents, activeIndex, overIndex);
      }

      updatePinnedAgents(newPinnedAgents);
    },
    [
      visibleAgentIds,
      visibleAgents,
      pinnedAgents,
      updatePinnedAgents,
      currentAgent,
      currentAgentIsPinned,
    ]
  );

  // Perform the actual move
  async function performChatMove(
    targetProjectId: number,
    chatSession: ChatSession
  ) {
    try {
      await handleMoveOperation({
        chatSession,
        targetProjectId,
        refreshChatSessions,
        refreshCurrentProjectDetails,
        fetchProjects: refreshProjects,
        currentProjectId,
      });
      const projectRefreshPromise = currentProjectId
        ? refreshCurrentProjectDetails()
        : refreshProjects();
      await Promise.all([refreshChatSessions(), projectRefreshPromise]);
    } catch (error) {
      console.error("Failed to move chat:", error);
      throw error;
    }
  }

  // Handle chat to project drag and drop
  const handleChatProjectDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeData = active.data.current;
      const overData = over.data.current;

      if (!activeData || !overData) {
        return;
      }

      // Check if we're dragging a chat onto a project
      if (
        activeData?.type === DRAG_TYPES.CHAT &&
        overData?.type === DRAG_TYPES.PROJECT
      ) {
        const chatSession = activeData.chatSession as ChatSession;
        const targetProject = overData.project as Project;
        const sourceProjectId = activeData.projectId;

        // Don't do anything if dropping on the same project
        if (sourceProjectId === targetProject.id) {
          return;
        }

        if (shouldShowMoveModal(chatSession)) {
          setPendingMoveChatSession(chatSession);
          setPendingMoveProjectId(targetProject.id);
          setShowMoveCustomAgentModal(true);
          return;
        }

        try {
          await performChatMove(targetProject.id, chatSession);
        } catch (error) {
          showErrorNotification("Failed to move chat. Please try again.");
        }
      }

      // Check if we're dragging a chat from a project to the Recents section
      if (
        activeData?.type === DRAG_TYPES.CHAT &&
        overData?.type === DRAG_TYPES.RECENTS
      ) {
        const chatSession = activeData.chatSession as ChatSession;
        const sourceProjectId = activeData.projectId;

        // Only remove from project if it was in a project
        if (sourceProjectId) {
          try {
            await removeChatSessionFromProject(chatSession.id);
            const projectRefreshPromise = currentProjectId
              ? refreshCurrentProjectDetails()
              : refreshProjects();
            await Promise.all([refreshChatSessions(), projectRefreshPromise]);
          } catch (error) {
            console.error("Failed to remove chat from project:", error);
          }
        }
      }
    },
    [
      currentProjectId,
      refreshChatSessions,
      refreshCurrentProjectDetails,
      refreshProjects,
    ]
  );

  const { isAdmin, isCurator, user } = useUser();
  const activeSidebarTab = useAppFocus();
  const createProjectModal = useCreateModal();
  const newWorkspaceModal = useCreateModal();
  const { workspaces } = useWorkspaces();
  const [workspacesOpen, setWorkspacesOpen] = useState(true);
  const libraryModal = useCreateModal();
  const showLogoWhenFolded = useShowLogoWhenFolded();
  const defaultAppMode =
    (user?.preferences?.default_app_mode?.toLowerCase() as "chat" | "search") ??
    "chat";
  const newSessionHref =
    combinedSettingsData?.disable_default_assistant && currentAgent
      ? `/app?agentId=${currentAgent.id}`
      : "/app";

  const buildButton = useMemo(
    () => (
      <div data-testid="AppSidebar/build">
        <SidebarTab
          icon={SvgDevKit}
          folded={folded}
          href={CRAFT_PATH}
          onClick={() => track(AnalyticsEvent.CLICKED_CRAFT_IN_SIDEBAR)}
        >
          Craft
        </SidebarTab>
      </div>
    ),
    [folded]
  );

  const moreAgentsButton = useMemo(
    () => (
      <div data-testid="AppSidebar/more-agents">
        <SidebarTab
          icon={
            folded || visibleAgents.length === 0
              ? SvgOnyxOctagon
              : SvgMoreHorizontal
          }
          href="/app/agents"
          folded={folded}
          selected={activeSidebarTab.isMoreAgents()}
          variant={folded ? "sidebar-heavy" : "sidebar-light"}
        >
          {visibleAgents.length === 0 ? "Explore Agents" : "More Agents"}
        </SidebarTab>
      </div>
    ),
    [folded, activeSidebarTab, visibleAgents]
  );
  const newProjectButton = useMemo(
    () => (
      <SidebarTab
        icon={SvgFolderPlus}
        onClick={() => createProjectModal.toggle(true)}
        selected={createProjectModal.isOpen}
        folded={folded}
        variant={folded ? "sidebar-heavy" : "sidebar-light"}
      >
        New Project
      </SidebarTab>
    ),
    [folded, createProjectModal.toggle, createProjectModal.isOpen]
  );
  const handleShowBuildIntro = useCallback(() => {
    setShowIntroAnimation(true);
  }, []);

  const adminPanelHref = isCurator
    ? "/admin/agents"
    : "/admin/configuration/language-models";
  const adminPanelLabel = isAdmin ? "Admin Panel" : "Curator Panel";

  const settingsButton = useMemo(
    () => (
      <div
        className={cn(
          "flex flex-col gap-1",
          folded && "items-center"
        )}
      >
        {(isAdmin || isCurator) &&
          (folded ? (
            <Tooltip tooltip={adminPanelLabel} side="right">
              <Link
                href={adminPanelHref as Route}
                aria-label={adminPanelLabel}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#EDF2FA] dark:bg-white/[0.08] text-[#1A73E8] dark:text-[#8AB4F8] hover:bg-[#D3E3FD] dark:hover:bg-[#1A73E8]/25 transition-all shadow-2xs"
              >
                <ShieldCheck className="h-[17px] w-[17px]" />
              </Link>
            </Tooltip>
          ) : (
            <Link
              href={adminPanelHref as Route}
              className="group flex items-center gap-2.5 rounded-full px-2 py-1.5 text-[13px] font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06] transition-all"
            >
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1A73E8] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8] transition-transform group-hover:scale-105">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <span className="truncate">{adminPanelLabel}</span>
            </Link>
          ))}
        <AccountPopover
          folded={folded}
          onShowBuildIntro={
            isOnyxCraftEnabled ? handleShowBuildIntro : undefined
          }
        />
      </div>
    ),
    [
      folded,
      isAdmin,
      isCurator,
      adminPanelHref,
      adminPanelLabel,
      handleShowBuildIntro,
      isOnyxCraftEnabled,
    ]
  );

  return (
    <>
      <createProjectModal.Provider>
        <CreateProjectModal />
      </createProjectModal.Provider>

      <newWorkspaceModal.Provider>
        <NewWorkspaceModal />
      </newWorkspaceModal.Provider>

      {previewLibraryFile && (
        <PreviewModal
          presentingDocument={previewLibraryFile}
          onClose={() => setPreviewLibraryFile(null)}
        />
      )}

      <libraryModal.Provider>
        <UserFilesModal
          title="Library & Files"
          description="Browse uploaded documents and images, upload new sources, or attach them directly to your active chat."
          recentFiles={allRecentFiles}
          selectedFileIds={currentMessageFiles.map((f) => f.id)}
          handleUploadChange={(e) => {
            const picked = e.target.files ? Array.from(e.target.files) : [];
            if (picked.length > 0) {
              void beginUpload(picked, currentProjectId);
            }
            e.target.value = "";
          }}
          onPickRecent={(file: ProjectFile) => {
            setCurrentMessageFiles((prev) =>
              prev.some((f) => f.id === file.id) ? prev : [...prev, file]
            );
            toast.success(`Attached "${file.name}" to current chat`);
          }}
          onUnpickRecent={(file: ProjectFile) => {
            setCurrentMessageFiles((prev) =>
              prev.filter((f) => f.id !== file.id)
            );
          }}
          onView={(file: ProjectFile) => {
            setPreviewLibraryFile({
              document_id: file.file_id || file.id,
              semantic_identifier: file.name,
            });
          }}
          onDelete={(file: ProjectFile) => {
            if (file.status === UserFileStatus.DELETING) return;
            void deleteUserFile(file.id)
              .then((res) => {
                if (!res.has_associations) {
                  setCurrentMessageFiles((prev) =>
                    prev.filter((f) => f.id !== file.id)
                  );
                  toast.success("File deleted from Library");
                } else {
                  toast.error("File is currently used by a project or agent.");
                }
              })
              .catch(() => toast.error("Failed to delete file"));
          }}
        />
      </libraryModal.Provider>

      {showMoveCustomAgentModal && (
        <MoveCustomAgentChatModal
          onCancel={() => {
            setShowMoveCustomAgentModal(false);
            setPendingMoveChatSession(null);
            setPendingMoveProjectId(null);
          }}
          onConfirm={async (doNotShowAgain: boolean) => {
            if (doNotShowAgain && typeof window !== "undefined") {
              window.localStorage.setItem(
                LOCAL_STORAGE_KEYS.HIDE_MOVE_CUSTOM_AGENT_MODAL,
                "true"
              );
            }
            const chat = pendingMoveChatSession;
            const target = pendingMoveProjectId;
            setShowMoveCustomAgentModal(false);
            setPendingMoveChatSession(null);
            setPendingMoveProjectId(null);
            if (chat && target != null) {
              try {
                await performChatMove(target, chat);
              } catch (error) {
                showErrorNotification("Failed to move chat. Please try again.");
              }
            }
          }}
        />
      )}

      {/* Intro animation overlay */}
      <AnimatePresence>
        {showIntroAnimation && (
          <motion.div
            className="fixed inset-0 z-9999"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <BuildModeIntroBackground />
            <BuildModeIntroContent
              onClose={() => {
                setShowIntroAnimation(false);
                dismissBuildModeNotification();
              }}
              onTryBuildMode={() => {
                setShowIntroAnimation(false);
                dismissBuildModeNotification();
                router.push(CRAFT_PATH);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <SidebarLayouts.Root foldable>
        <SidebarLayouts.Header
          showLogoWhenFolded={showLogoWhenFolded}
          logo={renderAppLogo}
        >
          {folded ? (
            <div className="flex flex-col items-center gap-2 pt-0.5">
              {/* Primary Google Gemini Squircle FAB */}
              <div data-testid="AppSidebar/new-session">
                <Tooltip tooltip="New chat" side="right">
                  <Link
                    href={newSessionHref as Route}
                    onClick={() => {
                      if (!activeSidebarTab.isNewSession()) return;
                      setAppMode(defaultAppMode);
                      reset();
                    }}
                    aria-label="New chat"
                    className={cn(
                      "inline-flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#D3E3FD] via-[#DCE8FD] to-[#E8DDFD] hover:from-[#C2D9FC] hover:to-[#DFD0FC] dark:from-[#263B5E] dark:to-[#312E63] text-[#0B57D0] dark:text-[#D3E3FD] ring-1 ring-[#A8C7FA]/75 dark:ring-[#7CACF8]/35 shadow-[0_3px_12px_-2px_rgba(26,115,232,0.28)] hover:shadow-[0_6px_16px_-2px_rgba(26,115,232,0.36)] hover:scale-[1.06] transition-all duration-150",
                      activeSidebarTab.isNewSession() &&
                        "ring-2 ring-[#1A73E8]/55"
                    )}
                  >
                    <MessageSquarePlus className="h-[18px] w-[18px]" />
                  </Link>
                </Tooltip>
              </div>

              {/* Search Chats Circle */}
              <ChatSearchCommandMenu
                trigger={
                  <button
                    type="button"
                    title="Search Chats (⌘K)"
                    aria-label="Search Chats"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE3EE] dark:border-white/10 bg-white/95 dark:bg-white/[0.06] hover:bg-[#E8F0FE] hover:border-[#A8C7FA] text-[#444746] dark:text-[#C4C7C5] hover:text-[#1A73E8] shadow-2xs hover:scale-[1.06] transition-all cursor-pointer"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                }
              />

              <div className="w-6 h-px bg-[#DCE3EE]/90 dark:bg-white/10 my-0.5" />

              {/* Google Material You Color-Coded Mini-Rail Icons */}
              <Tooltip tooltip="My persona · Brain" side="right">
                <Link
                  href="/app/persona"
                  aria-label="My persona"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.07]",
                    pathname === "/app/persona"
                      ? "bg-[#D3E3FD] text-[#0B57D0] ring-2 ring-[#1A73E8]/40 shadow-xs"
                      : "bg-[#E8F0FE] text-[#1A73E8] hover:bg-[#D2E3FC] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8]"
                  )}
                >
                  <UserCircle2 className="h-[17px] w-[17px]" />
                </Link>
              </Tooltip>

              <Tooltip tooltip="Library & Files" side="right">
                <button
                  type="button"
                  onClick={() => libraryModal.toggle(true)}
                  aria-label="Library & Files"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF7E0] text-[#E37400] hover:bg-[#FEEFC3] dark:bg-[#F9AB00]/20 dark:text-[#FDD663] hover:scale-[1.07] transition-all duration-150 cursor-pointer"
                >
                  <FolderOpen className="h-[17px] w-[17px]" />
                  {allRecentFiles.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] rounded-full bg-[#E37400] text-white text-[9px] font-bold flex items-center justify-center px-1 ring-2 ring-[#F6F9FE] dark:ring-[#141720]">
                      {allRecentFiles.length}
                    </span>
                  )}
                </button>
              </Tooltip>

              <Tooltip tooltip="Deep Research & Search" side="right">
                <button
                  type="button"
                  onClick={() => {
                    setAppMode("search");
                    if (pathname !== "/app") router.push("/app");
                  }}
                  aria-label="Deep Research & Search"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.07] cursor-pointer",
                    pathname === "/app" &&
                      "appMode" in queryState &&
                      queryState.appMode === "search"
                      ? "bg-[#C4EED0] text-[#0D652D] ring-2 ring-[#34A853]/45 shadow-xs"
                      : "bg-[#E6F4EA] text-[#137333] hover:bg-[#CEEAD6] dark:bg-[#34A853]/20 dark:text-[#81C995]"
                  )}
                >
                  <Sparkles className="h-[17px] w-[17px]" />
                </button>
              </Tooltip>

              <Tooltip tooltip="Explore Agents" side="right">
                <Link
                  href="/app/agents"
                  aria-label="Explore Agents"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.07]",
                    pathname.startsWith("/app/agents")
                      ? "bg-[#E9D5FF] text-[#681DA8] ring-2 ring-[#A142F4]/40 shadow-xs"
                      : "bg-[#F3E8FD] text-[#8430CE] hover:bg-[#E9D5FF] dark:bg-[#A142F4]/20 dark:text-[#D7AEFB]"
                  )}
                >
                  <Bot className="h-[17px] w-[17px]" />
                </Link>
              </Tooltip>

              <Tooltip tooltip="Apps & Connectors" side="right">
                <Link
                  href="/app/settings/connectors"
                  aria-label="Apps & Connectors"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.07]",
                    pathname === "/app/settings/connectors"
                      ? "bg-[#C2E7FF] text-[#005766] ring-2 ring-[#24C1E0]/45 shadow-xs"
                      : "bg-[#E4F7FB] text-[#007B83] hover:bg-[#CBF0F8] dark:bg-[#24C1E0]/20 dark:text-[#78D9EC]"
                  )}
                >
                  <Cable className="h-[17px] w-[17px]" />
                </Link>
              </Tooltip>

              <Tooltip tooltip="Customize AI" side="right">
                <Link
                  href="/app/settings/chat-preferences"
                  aria-label="Customize AI"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.07]",
                    pathname === "/app/settings/chat-preferences"
                      ? "bg-[#FAD2CF] text-[#A50E0E] ring-2 ring-[#EA4335]/40 shadow-xs"
                      : "bg-[#FCE8E6] text-[#C5221F] hover:bg-[#FAD2CF] dark:bg-[#EA4335]/20 dark:text-[#F28B82]"
                  )}
                >
                  <SlidersHorizontal className="h-[17px] w-[17px]" />
                </Link>
              </Tooltip>

              <Tooltip tooltip="Live Simulation" side="right">
                <Link
                  href={"/app/simulation" as Route}
                  aria-label="Live Simulation"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.07]",
                    pathname === "/app/simulation"
                      ? "bg-[#FCE8F3] text-[#BE185D] ring-2 ring-[#EC4899]/45 shadow-xs"
                      : "bg-gradient-to-br from-[#E8F0FE] to-[#FCE8F3] text-[#9B72CB] hover:from-[#D2E3FC] hover:to-[#FBCFE8] dark:from-[#4285F4]/20 dark:to-[#EC4899]/20 dark:text-[#F9A8D4]"
                  )}
                >
                  <Activity className="h-[17px] w-[17px]" />
                </Link>
              </Tooltip>

              {isOnyxCraftEnabled && buildButton}

              <div className="w-6 h-px bg-[#DCE3EE]/90 dark:bg-white/10 my-0.5" />

              <Tooltip tooltip="New Project" side="right">
                <button
                  type="button"
                  onClick={() => createProjectModal.toggle(true)}
                  aria-label="New Project"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-[#A8C7FA] dark:border-[#8AB4F8]/40 bg-white/80 dark:bg-white/[0.04] text-[#1A73E8] dark:text-[#8AB4F8] hover:bg-[#E8F0FE] dark:hover:bg-[#1A73E8]/20 hover:scale-[1.06] transition-all cursor-pointer"
                >
                  <FolderPlus className="h-[16px] w-[16px]" />
                </button>
              </Tooltip>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <div data-testid="AppSidebar/new-session" className="flex-1 min-w-0">
                  <Link
                    href={
                      combinedSettingsData?.disable_default_assistant && currentAgent
                        ? `/app?agentId=${currentAgent.id}`
                        : "/app"
                    }
                    onClick={() => {
                      if (!activeSidebarTab.isNewSession()) return;
                      setAppMode(defaultAppMode);
                      reset();
                    }}
                    className="group relative flex h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D3E3FD] via-[#DEEAFD] to-[#D6E2FE] hover:from-[#C2D9FC] hover:to-[#CADBFC] dark:from-[#263B5E] dark:to-[#203354] dark:hover:from-[#2E466F] dark:hover:to-[#284068] text-[#041E49] dark:text-[#D3E3FD] px-3.5 text-[13.5px] font-semibold tracking-[-0.01em] ring-1 ring-[#A8C7FA]/55 dark:ring-[#7CACF8]/30 shadow-[0_2px_8px_-2px_rgba(26,115,232,0.22),0_1px_2px_rgba(60,64,67,0.08)] hover:shadow-[0_4px_14px_-3px_rgba(26,115,232,0.3)] transition-all duration-150"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/95 dark:bg-[#16233B] text-[#1A73E8] dark:text-[#8AB4F8] shadow-2xs transition-transform duration-150 group-hover:scale-105">
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">New chat</span>
                  </Link>
                </div>

                <ChatSearchCommandMenu
                  trigger={
                    <button
                      type="button"
                      title="Search Chats (⌘K)"
                      aria-label="Search Chats"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE3EE] dark:border-white/10 bg-white/95 dark:bg-white/[0.06] hover:bg-[#E8F0FE] dark:hover:bg-[#1A73E8]/20 hover:border-[#A8C7FA] text-[#444746] dark:text-[#C4C7C5] hover:text-[#1A73E8] dark:hover:text-[#8AB4F8] transition-all cursor-pointer shadow-[0_1px_3px_rgba(60,64,67,0.08)]"
                    >
                      <Search className="h-4 w-4" />
                    </button>
                  }
                />
              </div>
              {isOnyxCraftEnabled && buildButton}
            </div>
          )}
        </SidebarLayouts.Header>

        <SidebarLayouts.Body scrollKey="app-sidebar">
          {isLoadingDynamicContent ? null : (
            <>
              {/* Google Material You Workspace Navigation */}
              {!folded && (
                <nav
                  aria-label="Workspace navigation"
                  className="flex flex-col gap-0.5 pb-2 border-b border-[#DCE3EE]/70 dark:border-white/[0.08]"
                >
                  <Link
                    href="/app/persona"
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150",
                      pathname === "/app/persona"
                        ? "bg-[#D3E3FD]/85 text-[#041E49] font-semibold shadow-2xs dark:bg-[#1A73E8]/25 dark:text-[#D3E3FD]"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname === "/app/persona"
                            ? "bg-white text-[#1A73E8] dark:bg-[#1A73E8]/35 dark:text-[#A8C7FA]"
                            : "bg-[#E8F0FE] text-[#1A73E8] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8]"
                        )}
                      >
                        <UserCircle2 className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">My persona</span>
                    </span>
                    <span className="rounded-full bg-gradient-to-r from-[#E8F0FE] to-[#F3E8FD] dark:from-[#1A73E8]/25 dark:to-[#A142F4]/25 text-[#1967D2] dark:text-[#A8C7FA] ring-1 ring-[#D2E3FC] dark:ring-[#8AB4F8]/25 px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em]">
                      Brain
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => libraryModal.toggle(true)}
                    className="group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06] transition-all duration-150 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FEF7E0] text-[#E37400] dark:bg-[#F9AB00]/20 dark:text-[#FDD663] transition-transform duration-150 group-hover:scale-105">
                        <FolderOpen className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Library &amp; Files</span>
                    </span>
                    {allRecentFiles.length > 0 && (
                      <span className="rounded-full bg-white/95 dark:bg-white/10 border border-[#DCE3EE] dark:border-white/10 px-2 py-[1px] text-[10.5px] font-medium tabular-nums text-[#444746] dark:text-[#C4C7C5]">
                        {allRecentFiles.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAppMode("search");
                      if (pathname !== "/app") router.push("/app");
                    }}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150 cursor-pointer",
                      pathname === "/app" && "appMode" in queryState && queryState.appMode === "search"
                        ? "bg-[#C4EED0]/85 text-[#072711] font-semibold shadow-2xs dark:bg-[#34A853]/25 dark:text-[#C4EED0]"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname === "/app" && "appMode" in queryState && queryState.appMode === "search"
                            ? "bg-white text-[#137333] dark:bg-[#34A853]/35 dark:text-[#81C995]"
                            : "bg-[#E6F4EA] text-[#137333] dark:bg-[#34A853]/20 dark:text-[#81C995]"
                        )}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Deep Research &amp; Search</span>
                    </span>
                  </button>

                  <Link
                    href="/app/agents"
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150",
                      pathname.startsWith("/app/agents")
                        ? "bg-[#E9D5FF]/75 text-[#3B0764] font-semibold shadow-2xs dark:bg-[#A142F4]/25 dark:text-[#E9D5FF]"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname.startsWith("/app/agents")
                            ? "bg-white text-[#8430CE] dark:bg-[#A142F4]/35 dark:text-[#D7AEFB]"
                            : "bg-[#F3E8FD] text-[#8430CE] dark:bg-[#A142F4]/20 dark:text-[#D7AEFB]"
                        )}
                      >
                        <Bot className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Explore Agents</span>
                    </span>
                    {visibleAgents.length > 0 && (
                      <span className="rounded-full bg-white/95 dark:bg-white/10 border border-[#DCE3EE] dark:border-white/10 px-2 py-[1px] text-[10.5px] font-medium tabular-nums text-[#444746] dark:text-[#C4C7C5]">
                        {visibleAgents.length}
                      </span>
                    )}
                  </Link>

                  <Link
                    href="/app/settings/connectors"
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150",
                      pathname === "/app/settings/connectors"
                        ? "bg-[#C2E7FF]/85 text-[#001D35] font-semibold shadow-2xs dark:bg-[#24C1E0]/25 dark:text-[#C2E7FF]"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname === "/app/settings/connectors"
                            ? "bg-white text-[#007B83] dark:bg-[#24C1E0]/35 dark:text-[#78D9EC]"
                            : "bg-[#E4F7FB] text-[#007B83] dark:bg-[#24C1E0]/20 dark:text-[#78D9EC]"
                        )}
                      >
                        <Cable className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Apps &amp; Connectors</span>
                    </span>
                  </Link>

                  <Link
                    href="/app/settings/chat-preferences"
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150",
                      pathname === "/app/settings/chat-preferences"
                        ? "bg-[#FAD2CF]/80 text-[#410E0B] font-semibold shadow-2xs dark:bg-[#EA4335]/25 dark:text-[#FAD2CF]"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname === "/app/settings/chat-preferences"
                            ? "bg-white text-[#C5221F] dark:bg-[#EA4335]/35 dark:text-[#F28B82]"
                            : "bg-[#FCE8E6] text-[#C5221F] dark:bg-[#EA4335]/20 dark:text-[#F28B82]"
                        )}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Customize AI</span>
                    </span>
                  </Link>

                  <Link
                    href={"/app/simulation" as Route}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150",
                      pathname === "/app/simulation"
                        ? "bg-gradient-to-r from-[#E8F0FE] to-[#FCE8F3] text-[#111827] font-semibold shadow-2xs dark:from-[#4285F4]/25 dark:to-[#EC4899]/25 dark:text-white"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname === "/app/simulation"
                            ? "bg-white text-[#EC4899] dark:bg-[#EC4899]/35 dark:text-[#F9A8D4]"
                            : "bg-gradient-to-br from-[#E8F0FE] to-[#FCE8F3] text-[#9B72CB] dark:from-[#4285F4]/20 dark:to-[#EC4899]/20 dark:text-[#F9A8D4]"
                        )}
                      >
                        <Activity className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Live Simulation</span>
                    </span>
                    <span className="rounded-full bg-gradient-to-r from-[#4285F4]/15 to-[#EC4899]/15 text-[#BE185D] dark:text-[#F9A8D4] px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.04em]">
                      Live
                    </span>
                  </Link>

                  <Link
                    href={"/app/apps" as Route}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-full px-2 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-all duration-150",
                      pathname === "/app/apps"
                        ? "bg-[#D3E3FD]/85 text-[#041E49] font-semibold shadow-2xs dark:bg-[#1A73E8]/25 dark:text-[#D3E3FD]"
                        : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105",
                          pathname === "/app/apps"
                            ? "bg-white text-[#1A73E8] dark:bg-[#1A73E8]/35 dark:text-[#A8C7FA]"
                            : "bg-[#E8F0FE] text-[#1A73E8] dark:bg-[#1A73E8]/20 dark:text-[#8AB4F8]"
                        )}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Get Desktop &amp; Mobile</span>
                    </span>
                    <span className="rounded-full bg-[#E8F0FE] dark:bg-[#1A73E8]/20 text-[#1967D2] dark:text-[#8AB4F8] px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.04em]">
                      Apps
                    </span>
                  </Link>
                </nav>
              )}

              {/* Material 3 Tonal Workspace Summary Capsule */}
              {!folded && (
                <div className="mt-1.5 mb-0.5 grid grid-cols-3 gap-1 rounded-16 border border-[#DCE3EE]/90 dark:border-white/[0.08] bg-white/85 dark:bg-white/[0.04] p-1 shadow-[0_1px_2px_rgba(60,64,67,0.05)]">
                  <div className="flex flex-col items-center justify-center rounded-12 py-1 px-1 hover:bg-[#F0F4F9] dark:hover:bg-white/[0.05] transition-colors">
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-[#1F1F1F] dark:text-white leading-tight">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#4285F4]" />
                      {chatSessions.length}
                    </span>
                    <span className="text-[10px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                      Chats
                    </span>
                  </div>
                  <div className="flex flex-col items-center justify-center rounded-12 py-1 px-1 hover:bg-[#F0F4F9] dark:hover:bg-white/[0.05] transition-colors">
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-[#137333] dark:text-[#81C995] leading-tight">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34A853]" />
                      {projects.length}
                    </span>
                    <span className="text-[10px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                      Projects
                    </span>
                  </div>
                  <Link
                    href="/app/agents"
                    className="flex flex-col items-center justify-center rounded-12 py-1 px-1 hover:bg-[#F3E8FD]/70 dark:hover:bg-white/[0.05] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-[#8430CE] dark:text-[#D7AEFB] leading-tight">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A142F4]" />
                      {visibleAgents.length}
                    </span>
                    <span className="text-[10px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                      Agents
                    </span>
                  </Link>
                </div>
              )}

              {/* Agents */}
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleAgentDragEnd}
              >
                <SidebarLayouts.Section
                  title="Pinned Agents"
                  action={
                    <Link
                      href="/app/agents/create"
                      title="Create New Agent"
                      aria-label="Create New Agent"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-08 text-text-03 hover:bg-background-tint-02 hover:text-[#343CED] transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Link>
                  }
                >
                  {visibleAgents.length > 0 ? (
                    <>
                      <SortableContext
                        items={visibleAgentIds}
                        strategy={verticalListSortingStrategy}
                      >
                        {visibleAgents.map((visibleAgent) => (
                          <AgentButton key={visibleAgent.id} agent={visibleAgent} />
                        ))}
                      </SortableContext>
                      {moreAgentsButton}
                    </>
                  ) : (
                    !folded && (
                      <Link
                        href="/app/agents/create"
                        className="group flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-medium text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06] hover:text-[#1A73E8] dark:hover:text-[#8AB4F8] transition-colors"
                      >
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-[#A8C7FA] text-[#1A73E8] dark:border-[#8AB4F8]/40 dark:text-[#8AB4F8]">
                          <Plus className="h-3 w-3 shrink-0" />
                        </span>
                        <span>New agent</span>
                      </Link>
                    )
                  )}
                </SidebarLayouts.Section>
              </DndContext>

              {/* Wrap Projects and Recents in a shared DndContext for chat-to-project drag */}
              <DndContext
                sensors={sensors}
                collisionDetection={pointerWithin}
                modifiers={[
                  restrictToFirstScrollableAncestor,
                  restrictToVerticalAxis,
                ]}
                onDragEnd={handleChatProjectDragEnd}
              >
                {/* Projects */}
                <SidebarLayouts.Section
                  title="Projects"
                  action={
                    <OpalButton
                      icon={SvgFolderPlus}
                      prominence="tertiary"
                      size="sm"
                      tooltip="New Project"
                      onClick={() => createProjectModal.toggle(true)}
                    />
                  }
                >
                  {projects.map((project) => (
                    <ProjectFolderButton key={project.id} project={project} />
                  ))}
                  {projects.length === 0 && newProjectButton}
                </SidebarLayouts.Section>

                {/* Workspaces */}
                {!folded && (
                  <div className="pt-1 pb-0.5">
                    <button
                      type="button"
                      onClick={() => setWorkspacesOpen((prev) => !prev)}
                      className="w-full flex items-center justify-between px-2 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-text-03 hover:text-text-05 transition-colors cursor-pointer"
                    >
                      <span>Workspaces</span>
                      <ChevronRight
                        className={cn(
                          "h-3 w-3 transition-transform duration-150",
                          workspacesOpen && "rotate-90"
                        )}
                      />
                    </button>
                    {workspacesOpen && (
                      <div className="mt-0.5 space-y-0.5">
                        {workspaces.map((ws) => {
                          const wsHref = `/app/workspaces/${ws.id}`;
                          const isActive = pathname === wsHref;
                          return (
                            <Link
                              key={ws.id}
                              href={wsHref as Route}
                              className={cn(
                                "flex items-center justify-between gap-2 rounded-full px-2.5 py-1.5 text-[13px] leading-[18px] tracking-[-0.006em] transition-colors",
                                isActive
                                  ? "bg-[#D3E3FD]/85 text-[#041E49] font-semibold dark:bg-[#1A73E8]/25 dark:text-[#D3E3FD]"
                                  : "font-medium text-[#3C4043] dark:text-[#E3E3E3] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06]"
                              )}
                            >
                              <span className="inline-flex items-center gap-2.5 truncate">
                                <Users className="h-[15px] w-[15px] shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
                                <span className="truncate">{ws.name}</span>
                              </span>
                              <span className="text-[11px] font-medium tabular-nums text-[#5F6368] dark:text-[#9AA0A6] shrink-0">
                                {ws.member_count}
                              </span>
                            </Link>
                          );
                        })}
                        <button
                          type="button"
                          data-testid="AppSidebar/new-workspace"
                          onClick={() => newWorkspaceModal.toggle(true)}
                          className="w-full flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-medium text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#E9EEF6] dark:hover:bg-white/[0.06] hover:text-[#1A73E8] dark:hover:text-[#8AB4F8] transition-colors text-left cursor-pointer"
                        >
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-[#A8C7FA] text-[#1A73E8] dark:border-[#8AB4F8]/40 dark:text-[#8AB4F8]">
                            <Plus className="h-3 w-3 shrink-0" />
                          </span>
                          <span>New workspace</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Recents */}
                <RecentsSection
                  chatSessions={chatSessions}
                  hasMore={hasMore}
                  isLoadingMore={isLoadingMore}
                  onLoadMore={loadMore}
                />
              </DndContext>
            </>
          )}
        </SidebarLayouts.Body>

        <SidebarLayouts.Footer>{settingsButton}</SidebarLayouts.Footer>
      </SidebarLayouts.Root>
    </>
  );
});
AppSidebar.displayName = "AppSidebar";

export default AppSidebar;
