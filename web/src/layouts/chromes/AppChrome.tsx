"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { RootLayout, RootLayoutRightPanelSlotContext } from "@opal/layouts";
import { cn, markdown } from "@opal/utils";
import { INTERACTIVE_SELECTOR, noProp } from "@/lib/utils";
import { useAppBackground } from "@/providers/AppBackgroundProvider";
import { useTheme } from "next-themes";
import useBrowserInfo from "@/hooks/useBrowserInfo";
import ShareChatSessionModal from "@/sections/modals/ShareChatSessionModal";
import { useProjectsContext } from "@/providers/ProjectsContext";
import useChatSessions from "@/hooks/useChatSessions";
import {
  shouldShowMoveModal,
  showErrorNotification,
} from "@/lib/sidebar/utils";
import { handleMoveOperation } from "@/lib/sidebar/svc";
import { LOCAL_STORAGE_KEYS } from "@/lib/sidebar/constants";
import { deleteChatSession } from "@/app/app/services/lib";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import WorkspaceAppLauncher from "@/components/WorkspaceAppLauncher";
import WorkspaceThemeSwitcher from "@/components/WorkspaceThemeSwitcher";
import FloatingWorkspaceDock from "@/components/FloatingWorkspaceDock";
import { useUser } from "@/providers/UserProvider";
import { Plus, Settings as SettingsIcon } from "lucide-react";
import MoveCustomAgentChatModal from "@/sections/modals/MoveCustomAgentChatModal";
import ConfirmationModalLayout from "@/refresh-components/layouts/ConfirmationModalLayout";
import FrostedDiv from "@/refresh-components/FrostedDiv";
import {
  Button,
  LineItemButton,
  PopoverMenu,
  Text,
} from "@opal/components";
import { PopoverSearchInput } from "@/sections/sidebar/ChatButton";
import SimplePopover from "@/refresh-components/SimplePopover";
import { useSidebarState } from "@opal/layouts";
import useScreenSize from "@/hooks/useScreenSize";
import {
  SvgBubbleText,
  SvgFolderIn,
  SvgMoreHorizontal,
  SvgSearchMenu,
  SvgShare,
  SvgSidebar,
  SvgTrash,
} from "@opal/icons";
import { useIsSearchModeAvailable, useSettings } from "@/lib/settings/hooks";
import type { AppMode } from "@/providers/QueryControllerProvider";
import useAppFocus from "@/hooks/useAppFocus";
import { useQueryController } from "@/providers/QueryControllerProvider";
import { useTierAtLeast } from "@/hooks/useTierAtLeast";
import { Tier } from "@/lib/settings/types";
import { useCustomFooterContent } from "@/lib/app/hooks";

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

function Header() {
  const appFocus = useAppFocus();
  const businessTier = useTierAtLeast(Tier.BUSINESS);
  const { state, setAppMode } = useQueryController();
  const isSearchModeAvailable = useIsSearchModeAvailable();
  const settings = useSettings();
  const { isMobile } = useScreenSize();
  const { setFolded } = useSidebarState();
  const [showShareModal, setShowShareModal] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [showMoveCustomAgentModal, setShowMoveCustomAgentModal] =
    useState(false);
  const [pendingMoveProjectId, setPendingMoveProjectId] = useState<
    number | null
  >(null);
  const [showMoveOptions, setShowMoveOptions] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [popoverItems, setPopoverItems] = useState<React.ReactNode[]>([]);
  const {
    projects,
    fetchProjects,
    refreshCurrentProjectDetails,
    currentProjectId,
  } = useProjectsContext();
  const { currentChatSession, refreshChatSessions, removeSession } =
    useChatSessions();
  const { user } = useUser();
  const pathname = usePathname();
  const router = useRouter();

  const userInitial = (
    user?.personalization?.name?.trim()?.[0] ||
    user?.email?.trim()?.[0] ||
    "Q"
  ).toUpperCase();

  const notebookTitle = (() => {
    if (appFocus.isChat() && currentChatSession?.name) {
      return currentChatSession.name;
    }
    if (pathname.startsWith("/app/agents/create")) return "New Agent Studio";
    if (pathname.startsWith("/app/agents/edit")) return "Edit Agent Studio";
    if (pathname.startsWith("/app/agents")) return "Explore Agents";
    if (pathname.startsWith("/app/persona")) return "My Persona";
    if (pathname.startsWith("/app/workspaces")) return "Workspace";
    if (pathname.startsWith("/app/settings")) return "Workspace Settings";
    if (appFocus.isProject()) return "Project Notebook";
    return "Untitled notebook";
  })();

  const customHeaderContent = settings.enterprise?.custom_header_content;
  const pageWithHeaderContent =
    appFocus.isChat() || appFocus.isNewSession() || appFocus.isAgent();

  const effectiveMode: AppMode =
    appFocus.isNewSession() && state.phase === "idle" ? state.appMode : "chat";

  const availableProjects = useMemo(() => {
    if (!projects) return [];
    return projects.filter((project) => project.id !== currentProjectId);
  }, [projects, currentProjectId]);

  const filteredProjects = useMemo(() => {
    if (!searchTerm) return availableProjects;
    const term = searchTerm.toLowerCase();
    return availableProjects.filter((project) =>
      project.name.toLowerCase().includes(term)
    );
  }, [availableProjects, searchTerm]);

  const resetMoveState = useCallback(() => {
    setShowMoveOptions(false);
    setSearchTerm("");
    setPendingMoveProjectId(null);
    setShowMoveCustomAgentModal(false);
  }, []);

  const performMove = useCallback(
    async (targetProjectId: number) => {
      if (!currentChatSession) return;
      try {
        await handleMoveOperation({
          chatSession: currentChatSession,
          targetProjectId,
          refreshChatSessions,
          refreshCurrentProjectDetails,
          fetchProjects,
          currentProjectId,
        });
        resetMoveState();
        setPopoverOpen(false);
      } catch (error) {
        console.error("Failed to move chat session:", error);
      }
    },
    [
      currentChatSession,
      refreshChatSessions,
      refreshCurrentProjectDetails,
      fetchProjects,
      currentProjectId,
      resetMoveState,
    ]
  );

  const handleMoveClick = useCallback(
    (projectId: number) => {
      if (!currentChatSession) return;
      if (shouldShowMoveModal(currentChatSession)) {
        setPendingMoveProjectId(projectId);
        setShowMoveCustomAgentModal(true);
        return;
      }
      void performMove(projectId);
    },
    [currentChatSession, performMove]
  );

  const handleDeleteChat = useCallback(async () => {
    if (!currentChatSession) return;
    try {
      const response = await deleteChatSession(currentChatSession.id);
      if (!response.ok) {
        throw new Error("Failed to delete chat session");
      }
      removeSession(currentChatSession.id);
      await Promise.all([refreshChatSessions(), fetchProjects()]);
      router.replace("/app");
      setDeleteModalOpen(false);
    } catch (error) {
      console.error("Failed to delete chat:", error);
      showErrorNotification("Failed to delete chat. Please try again.");
    }
  }, [
    currentChatSession,
    refreshChatSessions,
    removeSession,
    fetchProjects,
    router,
  ]);

  const setDeleteConfirmationModalOpen = useCallback((open: boolean) => {
    setDeleteModalOpen(open);
    if (open) {
      setPopoverOpen(false);
    }
  }, []);

  useEffect(() => {
    const items = showMoveOptions
      ? [
          <PopoverSearchInput
            key="search"
            setShowMoveOptions={setShowMoveOptions}
            onSearch={setSearchTerm}
          />,
          ...filteredProjects.map((project) => (
            <LineItemButton
              key={project.id}
              sizePreset="main-ui"
              rounding="sm"
              icon={SvgFolderIn}
              title={project.name}
              onClick={noProp(() => handleMoveClick(project.id))}
            />
          )),
        ]
      : [
          <LineItemButton
            key="move"
            sizePreset="main-ui"
            rounding="sm"
            icon={SvgFolderIn}
            title="Move to Project"
            onClick={noProp(() => setShowMoveOptions(true))}
          />,
          <LineItemButton
            key="delete"
            sizePreset="main-ui"
            rounding="sm"
            color="danger"
            icon={SvgTrash}
            title="Delete"
            onClick={noProp(() => setDeleteConfirmationModalOpen(true))}
          />,
        ];

    setPopoverItems(items);
  }, [
    showMoveOptions,
    filteredProjects,
    currentChatSession,
    setDeleteConfirmationModalOpen,
    handleMoveClick,
  ]);

  return (
    <>
      {showShareModal && currentChatSession && (
        <ShareChatSessionModal
          chatSession={currentChatSession}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {showMoveCustomAgentModal && (
        <MoveCustomAgentChatModal
          onCancel={resetMoveState}
          onConfirm={async (doNotShowAgain: boolean) => {
            if (doNotShowAgain && typeof window !== "undefined") {
              window.localStorage.setItem(
                LOCAL_STORAGE_KEYS.HIDE_MOVE_CUSTOM_AGENT_MODAL,
                "true"
              );
            }
            if (pendingMoveProjectId != null) {
              await performMove(pendingMoveProjectId);
            }
          }}
        />
      )}

      {deleteModalOpen && (
        <ConfirmationModalLayout
          title="Delete Chat"
          icon={SvgTrash}
          onClose={() => setDeleteModalOpen(false)}
          submit={
            <Button variant="danger" onClick={handleDeleteChat}>
              Delete
            </Button>
          }
        >
          Are you sure you want to delete this chat? This action cannot be
          undone.
        </ConfirmationModalLayout>
      )}

      {!appFocus.isSharedChat() && (
        <RootLayout.Header>
          <div className="w-full h-full px-2.5 sm:px-4 pt-2 pb-0.5">
            <div className="w-full h-full flex flex-row justify-between items-center px-3 sm:px-4 rounded-16 bg-background-neutral-00/78 backdrop-blur-xl border border-border-01/85 shadow-[0_10px_28px_-14px_rgba(10,10,10,0.14)] gap-3">
            {/* Left: Mobile drawer toggle + Dynamic Notebook Title + Chat/Search switcher */}
            <div className="flex items-center gap-2.5 min-w-0">
              {isMobile && (
                <Button
                  prominence="internal"
                  icon={SvgSidebar}
                  onClick={() => setFolded(false)}
                />
              )}
              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden sm:inline-flex items-center rounded-full bg-[#ECEEFF] text-[#343CED] dark:bg-[#23295E] dark:text-[#8E96FF] px-2.5 py-0.5 text-[11px] font-bold shrink-0">
                  {settings.appName}
                </span>
                <span className="text-sm sm:text-base font-semibold text-text-05 truncate max-w-[180px] sm:max-w-[300px]">
                  {notebookTitle}
                </span>
              </div>
              {businessTier &&
                isSearchModeAvailable &&
                appFocus.isNewSession() &&
                state.phase === "idle" && (
                  <div
                    role="tablist"
                    aria-label="App mode"
                    className="hidden md:inline-flex items-center rounded-full bg-background-tint-02 border border-border-01 p-0.5 gap-0.5 ml-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveMode === "chat"}
                      onClick={() => setAppMode("chat")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer",
                        effectiveMode === "chat"
                          ? "bg-theme-primary-05 text-text-light-05 shadow-xs"
                          : "text-text-03 hover:text-text-05"
                      )}
                    >
                      <SvgBubbleText size={13} className="stroke-current" />
                      <span>Chat</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveMode === "search"}
                      onClick={() => setAppMode("search")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer",
                        effectiveMode === "search"
                          ? "bg-theme-primary-05 text-text-light-05 shadow-xs"
                          : "text-text-03 hover:text-text-05"
                      )}
                    >
                      <SvgSearchMenu size={13} className="stroke-current" />
                      <span>Search</span>
                    </button>
                  </div>
                )}
            </div>

            {/* Center: Optional Enterprise custom header content */}
            {pageWithHeaderContent && customHeaderContent && (
              <div className="hidden lg:flex flex-col items-center overflow-hidden flex-1">
                <span className="text-center w-full truncate">
                  <Text color="text-03">{customHeaderContent}</Text>
                </span>
              </div>
            )}

            {/* Right: Gemini Notebook Utility Cluster (+ New, Share/More, Settings, 9-dot Launcher, Avatar) */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
              {appFocus.isChat() && currentChatSession && (
                <FrostedDiv className="flex shrink flex-row items-center">
                  <Button
                    icon={SvgShare}
                    prominence="tertiary"
                    interaction={showShareModal ? "hover" : "rest"}
                    responsiveHideText
                    onClick={() => setShowShareModal(true)}
                    aria-label="share-chat-button"
                  >
                    Share
                  </Button>
                  <SimplePopover
                    trigger={
                      <Button
                        icon={SvgMoreHorizontal}
                        prominence="tertiary"
                        interaction={popoverOpen ? "hover" : "rest"}
                      />
                    }
                    onOpenChange={(state) => {
                      setPopoverOpen(state);
                      if (!state) {
                        setShowMoveOptions(false);
                        setSearchTerm("");
                      }
                    }}
                    side="bottom"
                    align="end"
                  >
                    <PopoverMenu>{popoverItems}</PopoverMenu>
                  </SimplePopover>
                </FrostedDiv>
              )}

              <Link
                href="/app"
                title="New notebook session"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-tint-01 hover:bg-background-tint-02 px-3 py-1 text-xs font-semibold text-text-04 hover:text-text-05 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </Link>

              <WorkspaceThemeSwitcher compact />

              <Link
                href="/app/settings/general"
                title="Workspace Settings"
                aria-label="Workspace Settings"
                className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full text-text-03 hover:bg-background-tint-02 hover:text-text-05 transition-colors"
              >
                <SettingsIcon className="h-4 w-4" />
              </Link>

              <WorkspaceAppLauncher />

              <Link
                href="/app/settings/general"
                title={user?.email ?? "Account Settings"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#141414] dark:bg-[#343CED] text-white text-xs font-semibold ring-2 ring-[#343CED]/25 hover:opacity-90 transition-opacity"
              >
                {userInitial}
              </Link>
            </div>
            </div>
          </div>
        </RootLayout.Header>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

function Footer() {
  const appFocus = useAppFocus();
  const customFooterContent = useCustomFooterContent();

  return (
    <RootLayout.Footer>
      <div
        className={cn(
          "relative w-full flex flex-row justify-center items-center gap-2 px-2 sm:px-4 mt-auto",
          // # Note (from @raunakab):
          //
          // The conditional rendering of vertical padding based on the current page is intentional.
          // The `AppInputBar` has `shadow-01` applied, which extends ~14px below it.
          // Because the content area in `AppChrome` uses `overflow-auto`, the shadow would be
          // clipped at the container boundary — causing a visible rendering artefact.
          //
          // To fix this, `AppPage.tsx` uses animated spacer divs around `AppInputBar` to
          // give the shadow breathing room. However, that extra space adds visible gap
          // between the input and the Footer. To compensate, we remove the Footer's top
          // padding when `appFocus.isChat()`.
          //
          // There is a corresponding note inside `AppInputBar.tsx` and `AppPage.tsx`
          // explaining this. Please refer to those notes as well.
          appFocus.isChat() ? "pb-2" : "py-2"
        )}
      >
        <Text font="secondary-action" color="text-03">
          {markdown(customFooterContent)}
        </Text>
      </div>
    </RootLayout.Footer>
  );
}

// ---------------------------------------------------------------------------
// AppChrome
// ---------------------------------------------------------------------------

export interface StudioDockControls {
  showStudioToggle: boolean;
  studioOpen: boolean;
  onToggleStudio: () => void;
}

const StudioDockControlsContext = createContext<
  Dispatch<SetStateAction<StudioDockControls | null>> | undefined
>(undefined);

export function useSetStudioDockControls() {
  return useContext(StudioDockControlsContext);
}

interface AppChromeProps {
  children: React.ReactNode;
}

export default function AppChrome({ children }: AppChromeProps) {
  const [rightPanel, setRightPanel] = useState<ReactNode>(null);
  const [studioControls, setStudioControls] =
    useState<StudioDockControls | null>(null);

  const appFocus = useAppFocus();
  const { hasBackground, appBackgroundUrl } = useAppBackground();
  const { resolvedTheme } = useTheme();
  const { isSafari } = useBrowserInfo();
  const isLightMode = resolvedTheme === "light";
  const showBackground =
    hasBackground && (appFocus.isChat() || appFocus.isNewSession());

  const horizontalBlurMask = `linear-gradient(
    to right,
    transparent 0%,
    black max(0%, calc(50% - 25rem)),
    black min(100%, calc(50% + 25rem)),
    transparent 100%
  )`;

  const inputWasFocused = useRef(false);

  // Track whether the chat input was focused before a mousedown, so we can
  // restore focus on mouseup if no text was selected. This preserves
  // click-drag text selection while keeping the input focused on plain clicks.
  const handleMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const activeEl = document.activeElement;
      const isFocused =
        activeEl instanceof HTMLElement &&
        activeEl.id === "onyx-chat-input-textbox";
      const target = event.target;
      const isInteractive =
        target instanceof HTMLElement && !!target.closest(INTERACTIVE_SELECTOR);
      inputWasFocused.current = isFocused && !isInteractive;
    },
    []
  );

  const handleMouseUp = useCallback(() => {
    if (!inputWasFocused.current) return;
    inputWasFocused.current = false;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const textarea = document.getElementById("onyx-chat-input-textbox");
    if (textarea && document.activeElement !== textarea) {
      textarea.focus();
    }
  }, []);

  return (
    <StudioDockControlsContext.Provider value={setStudioControls}>
    <RootLayoutRightPanelSlotContext.Provider value={setRightPanel}>
      <RootLayout.App
        data-main-container
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
      >
        <div className="flex flex-row flex-1 min-h-0">
          <div
            className={cn(
              "@container relative isolate flex-1 flex flex-col min-h-0",
              showBackground && "bg-cover bg-center bg-fixed"
            )}
            style={
              showBackground
                ? { backgroundImage: `url(${appBackgroundUrl})` }
                : undefined
            }
          >
            {/* Effect 1 — Vignette overlay for custom backgrounds (disabled in light mode).
              z-[-1] keeps overlays below the normal-flow header/content/footer. */}
            {showBackground && !isLightMode && (
              <div
                className="absolute z-[-1] inset-0 pointer-events-none"
                style={{
                  background: `
                  linear-gradient(to bottom, rgba(0, 0, 0, 0.4) 0%, transparent 4rem),
                  linear-gradient(to top, rgba(0, 0, 0, 0.4) 0%, transparent 4rem)
                `,
                }}
              />
            )}
            {/* Effect 2 — Semi-transparent overlay for readability when background is set */}
            {showBackground && appFocus.isChat() && (
              <>
                <div className="absolute z-[-1] inset-0 backdrop-blur-[1px] pointer-events-none" />
                {isSafari ? (
                  <div
                    className="absolute z-[-1] inset-0 bg-cover bg-center bg-fixed pointer-events-none"
                    style={{
                      backgroundImage: `url(${appBackgroundUrl})`,
                      filter: "blur(16px)",
                      maskImage: horizontalBlurMask,
                      WebkitMaskImage: horizontalBlurMask,
                    }}
                  />
                ) : (
                  <div
                    className="absolute z-[-1] inset-0 backdrop-blur-md transition-all duration-600 pointer-events-none"
                    style={{
                      maskImage: horizontalBlurMask,
                      WebkitMaskImage: horizontalBlurMask,
                    }}
                  />
                )}
              </>
            )}

            {/* Animated Living Luminescence Canvas Orbs */}
            {!showBackground && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
              >
                <motion.div
                  animate={{ x: [0, 36, -18, 0], y: [0, 24, -14, 0], scale: [1, 1.1, 0.96, 1] }}
                  transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute -top-28 left-[10%] h-96 w-96 rounded-full bg-[#343CED]/14 dark:bg-[#4850F2]/20 blur-3xl"
                />
                <motion.div
                  animate={{ x: [0, -32, 20, 0], y: [0, -24, 14, 0], scale: [1, 1.12, 0.95, 1] }}
                  transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute bottom-[-12%] right-[12%] h-88 w-88 rounded-full bg-[#D8FD49]/26 dark:bg-[#D8FD49]/8 blur-3xl"
                />
              </div>
            )}

            {/* Header */}
            <Header />
            <RootLayout.MainContent>{children}</RootLayout.MainContent>
            <Footer />
          </div>
          {rightPanel}
        </div>
        <FloatingWorkspaceDock
          showStudioToggle={studioControls?.showStudioToggle ?? false}
          studioOpen={studioControls?.studioOpen ?? false}
          onToggleStudio={studioControls?.onToggleStudio}
        />
      </RootLayout.App>
    </RootLayoutRightPanelSlotContext.Provider>
    </StudioDockControlsContext.Provider>
  );
}
