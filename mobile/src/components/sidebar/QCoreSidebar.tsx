import { useMemo, useState } from "react";
import { Alert, Pressable, TextInput, View } from "react-native";
import { router } from "expo-router";

import { SidebarLayouts, SidebarTab, useSidebar } from "@/components/sidebar";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useChatSessions, useDeleteChatSession } from "@/hooks/useChatSessions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import SvgBubbleText from "@/icons/bubble-text";
import SvgFolder from "@/icons/folder";
import SvgPlus from "@/icons/plus";
import SvgQCoreLogo from "@/icons/qcore-logo";
import SvgSearch from "@/icons/search";
import SvgSettings from "@/icons/settings";
import SvgSparkles from "@/icons/sparkles";
import SvgTrash from "@/icons/trash";
import { useWorkspaceStore } from "@/state/workspace";

export function QCoreSidebar() {
  const { setFolded } = useSidebar();
  const [searchQuery, setSearchQuery] = useState("");
  const { data: user } = useCurrentUser();
  const { data: sessionsData } = useChatSessions();
  const deleteSession = useDeleteChatSession();

  const activeSessionId = useWorkspaceStore((s) => s.activeSessionId);
  const setActiveSession = useWorkspaceStore((s) => s.setActiveSession);
  const startNewChat = useWorkspaceStore((s) => s.startNewChat);

  const filteredSessions = useMemo(() => {
    const sessions = sessionsData?.sessions ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => (s.name ?? "New Chat").toLowerCase().includes(q));
  }, [sessionsData?.sessions, searchQuery]);

  function handleSelectSession(sessionId: string) {
    setActiveSession(sessionId);
    setFolded(true);
  }

  function handleNewChat() {
    startNewChat();
    setFolded(true);
  }

  function confirmDelete(sessionId: string, name: string | null) {
    Alert.alert(
      "Delete chat?",
      `Remove "${name || "Untitled chat"}" from your history?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteSession.mutate(sessionId);
            if (activeSessionId === sessionId) {
              startNewChat();
            }
          },
        },
      ],
    );
  }

  return (
    <SidebarLayouts.Root foldable>
      <SidebarLayouts.Header
        logo={() => (
          <View className="flex-row items-center gap-2 px-1">
            <SvgQCoreLogo size={24} />
            <View>
              <Text font="heading-h3" className="text-text-04">
                q.core
              </Text>
              <Text font="figure-small-label" className="text-text-02">
                Powered by arQuon
              </Text>
            </View>
          </View>
        )}
      >
        <View className="gap-2">
          <Pressable
            onPress={handleNewChat}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-action-link-05 px-3 py-2.5 active:opacity-90"
          >
            <Icon as={SvgPlus} size={16} className="text-white" />
            <Text font="main-ui-action" className="text-white">
              New Chat
            </Text>
          </Pressable>

          <View className="flex-row items-center gap-2 rounded-xl border border-border-01 bg-background-neutral-00 px-3 py-2">
            <Icon as={SvgSearch} size={15} className="text-text-02" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search chats..."
              placeholderTextColor="#888888"
              className="flex-1 text-sm text-text-04"
            />
          </View>
        </View>
      </SidebarLayouts.Header>

      <SidebarLayouts.Body scrollKey="qcore-sidebar">
        <SidebarLayouts.Section title="Workspace">
          <SidebarTab
            icon={SvgSparkles}
            onPress={() => {
              setFolded(true);
              router.push("/agents");
            }}
          >
            Agents
          </SidebarTab>
          <SidebarTab
            icon={SvgFolder}
            onPress={() => {
              setFolded(true);
              router.push("/projects");
            }}
          >
            Projects
          </SidebarTab>
        </SidebarLayouts.Section>

        <SidebarLayouts.Section title="Recent Chats">
          {filteredSessions.length === 0 ? (
            <Text font="secondary-body" className="px-2 py-2 text-text-02">
              {searchQuery ? "No matching chats" : "No chats yet"}
            </Text>
          ) : (
            filteredSessions.map((session) => (
              <SidebarTab
                key={session.id}
                icon={SvgBubbleText}
                selected={activeSessionId === session.id}
                onPress={() => handleSelectSession(session.id)}
                rightChildren={
                  <Pressable
                    onPress={() => confirmDelete(session.id, session.name)}
                    hitSlop={8}
                    className="p-1"
                  >
                    <Icon as={SvgTrash} size={14} className="text-text-02" />
                  </Pressable>
                }
              >
                {session.name || "New Chat"}
              </SidebarTab>
            ))
          )}
        </SidebarLayouts.Section>
      </SidebarLayouts.Body>

      <SidebarLayouts.Footer>
        <SidebarTab
          icon={SvgSettings}
          variant="sidebar-light"
          onPress={() => {
            setFolded(true);
            router.push("/settings");
          }}
        >
          {user?.email ?? "Settings"}
        </SidebarTab>
      </SidebarLayouts.Footer>
    </SidebarLayouts.Root>
  );
}
