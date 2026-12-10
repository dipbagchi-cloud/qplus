import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";

import { stopChatSession, submitMessageFeedback } from "@/api/chat/chatApi";
import { sendChatMessageStream, type StreamHandle } from "@/api/chat/streaming";
import { getErrorMessage } from "@/api/errors";
import { QUERY_KEYS } from "@/api/query-keys";
import type { ChatMessageDetail, SavedSearchDoc } from "@/api/types";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { ModelPickerModal } from "@/components/chat/ModelPickerModal";
import { useSidebar } from "@/components/sidebar";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useChatSession } from "@/hooks/useChatSession";
import { useLlmProviders } from "@/hooks/useLlmProviders";
import { usePersonas } from "@/hooks/usePersonas";
import SvgChevronDown from "@/icons/chevron-down";
import SvgPlus from "@/icons/plus";
import SvgQCoreLogo from "@/icons/qcore-logo";
import SvgSend from "@/icons/send";
import SvgSidebar from "@/icons/sidebar";
import SvgSparkles from "@/icons/sparkles";
import SvgStop from "@/icons/stop";
import { useSession } from "@/state/session";
import { useWorkspaceStore } from "@/state/workspace";

const DEFAULT_PROMPTS = [
  "Summarize our latest company updates",
  "Help me draft an architecture proposal",
  "Search knowledge base for onboarding steps",
];

export function ChatWorkspace() {
  const { setFolded } = useSidebar();
  const queryClient = useQueryClient();
  const serverUrl = useSession((s) => s.serverUrl);

  const activeSessionId = useWorkspaceStore((s) => s.activeSessionId);
  const activePersonaId = useWorkspaceStore((s) => s.activePersonaId);
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId);
  const selectedModel = useWorkspaceStore((s) => s.selectedModel);
  const selectedModelLabel = useWorkspaceStore((s) => s.selectedModelLabel);
  const deepResearch = useWorkspaceStore((s) => s.deepResearch);
  const setActiveSession = useWorkspaceStore((s) => s.setActiveSession);
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const setSelectedModel = useWorkspaceStore((s) => s.setSelectedModel);
  const setDeepResearch = useWorkspaceStore((s) => s.setDeepResearch);
  const startNewChat = useWorkspaceStore((s) => s.startNewChat);

  const { data: sessionDetail, isLoading: isSessionLoading } =
    useChatSession(activeSessionId);
  const { data: personas = [] } = usePersonas();
  const { data: llmData } = useLlmProviders();

  const [draft, setDraft] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [optimisticState, setOptimisticState] = useState<{
    sessionId: string | null;
    messages: ChatMessageDetail[];
  }>({ sessionId: null, messages: [] });
  const nextTempIdRef = useRef(-1000);
  const streamRef = useRef<StreamHandle | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);

  const activePersona = useMemo(
    () => personas.find((p) => p.id === activePersonaId) ?? personas[0],
    [personas, activePersonaId],
  );

  const messages: ChatMessageDetail[] = useMemo(() => {
    const serverMessages = activeSessionId ? (sessionDetail?.messages ?? []) : [];
    const matchingOptimistic =
      optimisticState.sessionId === activeSessionId
        ? optimisticState.messages
        : [];
    if (matchingOptimistic.length === 0) return serverMessages;
    return [...serverMessages, ...matchingOptimistic];
  }, [activeSessionId, sessionDetail?.messages, optimisticState]);

  async function handleSend(overrideText?: string) {
    const text = (overrideText ?? draft).trim();
    if (!text || isStreaming) return;

    if (!overrideText) setDraft("");
    setIsStreaming(true);

    const nowIso = new Date().toISOString();
    const tempUserId = nextTempIdRef.current;
    const tempAssistantId = tempUserId - 1;
    nextTempIdRef.current -= 2;

    const userMsg: ChatMessageDetail = {
      message_id: tempUserId,
      parent_message: null,
      latest_child_message: tempAssistantId,
      message: text,
      message_type: "user",
      time_sent: nowIso,
    };

    const assistantMsg: ChatMessageDetail = {
      message_id: tempAssistantId,
      parent_message: tempUserId,
      latest_child_message: null,
      message: "",
      reasoning_tokens: "",
      message_type: "assistant",
      context_docs: [],
      time_sent: nowIso,
      model_display_name: selectedModelLabel ?? undefined,
    };

    const startingSessionId = activeSessionId;
    setOptimisticState((prev) => ({
      sessionId: startingSessionId,
      messages: [
        ...(prev.sessionId === startingSessionId ? prev.messages : []),
        userMsg,
        assistantMsg,
      ],
    }));

    let resolvedSessionId = startingSessionId;
    let resolvedAssistantId = tempAssistantId;

    const handle = sendChatMessageStream(
      {
        message: text,
        chat_session_id: activeSessionId,
        chat_session_info: activeSessionId
          ? undefined
          : {
              persona_id: activePersona?.id ?? activePersonaId,
              project_id: activeProjectId,
            },
        parent_message_id: activeSessionId ? -1 : null,
        llm_override: selectedModel,
        deep_research: deepResearch,
        include_citations: true,
      },
      {
        onSessionId: (newId) => {
          resolvedSessionId = newId;
          setActiveSession(newId);
          setOptimisticState((prev) => ({ ...prev, sessionId: newId }));
        },
        onMessageIds: ({ assistantMessageId }) => {
          if (typeof assistantMessageId === "number") {
            resolvedAssistantId = assistantMessageId;
          }
        },
        onDelta: (delta) => {
          setOptimisticState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) =>
              m.message_id === tempAssistantId
                ? { ...m, message: m.message + delta }
                : m,
            ),
          }));
        },
        onReasoningDelta: (reasoning) => {
          setOptimisticState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) =>
              m.message_id === tempAssistantId
                ? {
                    ...m,
                    reasoning_tokens: (m.reasoning_tokens ?? "") + reasoning,
                  }
                : m,
            ),
          }));
        },
        onDocuments: (docs: SavedSearchDoc[]) => {
          setOptimisticState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) =>
              m.message_id === tempAssistantId
                ? { ...m, context_docs: docs }
                : m,
            ),
          }));
        },
        onError: (errorMessage) => {
          setOptimisticState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) =>
              m.message_id === tempAssistantId
                ? { ...m, error: errorMessage }
                : m,
            ),
          }));
        },
      },
    );

    streamRef.current = handle;

    try {
      await handle.done;
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to send message.");
      setOptimisticState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.message_id === tempAssistantId ? { ...m, error: msg } : m,
        ),
      }));
    } finally {
      streamRef.current = null;
      setIsStreaming(false);
      // Sync authoritative messages and session list from backend.
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.chatSessions(serverUrl),
      });
      if (resolvedSessionId) {
        await queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.chatSession(serverUrl, resolvedSessionId),
        });
      }
      if (resolvedAssistantId !== tempAssistantId) {
        setOptimisticState({ sessionId: resolvedSessionId, messages: [] });
      }
    }
  }

  function handleStop() {
    streamRef.current?.abort();
    if (activeSessionId) {
      void stopChatSession(activeSessionId);
    }
    setIsStreaming(false);
  }

  async function handleFeedback(messageId: number, isPositive: boolean | null) {
    try {
      await submitMessageFeedback({ chatMessageId: messageId, isPositive });
      if (activeSessionId) {
        void queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.chatSession(serverUrl, activeSessionId),
        });
      }
    } catch {
      // Non-blocking feedback
    }
  }

  const starterChips =
    activePersona?.starter_messages?.map((s) => s.message).filter(Boolean) ??
    DEFAULT_PROMPTS;

  return (
    <SafeAreaView
      style={{ flex: 1 }}
      className="flex-1 bg-background-neutral-00"
    >
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border-01 px-3 py-2.5">
        <Pressable
          onPress={() => setFolded(false)}
          hitSlop={8}
          className="rounded-lg p-2 active:bg-background-tint-02"
        >
          <Icon as={SvgSidebar} size={22} className="text-text-04" />
        </Pressable>

        <Pressable
          onPress={() => setPickerOpen(true)}
          className="max-w-[65%] flex-row items-center gap-1.5 rounded-full border border-border-01 bg-background-tint-01 px-3.5 py-1.5 active:bg-background-tint-02"
        >
          <Text
            font="main-ui-action"
            numberOfLines={1}
            className="text-text-04"
          >
            {activePersona?.name ?? "Q.core"}
            {selectedModelLabel ? ` · ${selectedModelLabel}` : ""}
          </Text>
          <Icon as={SvgChevronDown} size={14} className="text-text-03" />
        </Pressable>

        <Pressable
          onPress={() => startNewChat()}
          hitSlop={8}
          className="rounded-lg p-2 active:bg-background-tint-02"
        >
          <Icon as={SvgPlus} size={20} className="text-text-04" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {/* Message timeline or Welcome State */}
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingTop: 16,
            paddingBottom: 16,
          }}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: true })
          }
          keyboardShouldPersistTaps="handled"
        >
          {isSessionLoading && activeSessionId ? (
            <View className="flex-1 items-center justify-center py-12">
              <ActivityIndicator />
              <Text font="secondary-body" className="mt-2 text-text-02">
                Loading conversation...
              </Text>
            </View>
          ) : messages.length === 0 ? (
            <View className="flex-1 items-center justify-center px-6">
              <SvgQCoreLogo size={48} />
              <Text font="heading-h2" className="mt-4 text-center text-text-04">
                {activePersona?.name || "Welcome to Q.core"}
              </Text>
              <Text
                font="main-ui-body"
                className="mt-1.5 text-center text-text-03"
              >
                {activePersona?.description ||
                  "Ask anything across your workspace, documents, and agents."}
              </Text>

              <View className="mt-6 w-full gap-2">
                {starterChips.slice(0, 3).map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => void handleSend(prompt)}
                    className="rounded-xl border border-border-01 bg-background-tint-01 px-4 py-3 active:bg-background-tint-02"
                  >
                    <Text font="main-ui-body" className="text-text-04">
                      {prompt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            messages.map((msg, index) => (
              <MessageBubble
                key={`${msg.message_id}-${index}`}
                message={msg}
                isStreaming={
                  isStreaming &&
                  index === messages.length - 1 &&
                  msg.message_type === "assistant"
                }
                onFeedback={handleFeedback}
              />
            ))
          )}
        </ScrollView>

        {/* Composer */}
        <View className="border-t border-border-01 bg-background-neutral-00 px-3 pb-3 pt-2">
          <View className="mb-2 flex-row items-center gap-2">
            <Pressable
              onPress={() => setDeepResearch(!deepResearch)}
              className={`flex-row items-center gap-1.5 rounded-full border px-3 py-1 ${
                deepResearch
                  ? "border-action-link-05 bg-action-link-05/10"
                  : "border-border-01 bg-background-tint-01"
              }`}
            >
              <Icon
                as={SvgSparkles}
                size={13}
                className={
                  deepResearch ? "text-action-link-05" : "text-text-03"
                }
              />
              <Text
                font="secondary-body"
                className={
                  deepResearch ? "text-action-link-05" : "text-text-03"
                }
              >
                Deep Research
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-end gap-2 rounded-2xl border border-border-01 bg-background-tint-01 px-3 py-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Message Q.core..."
              placeholderTextColor="#888888"
              multiline
              maxLength={8000}
              className="max-h-32 flex-1 py-1 text-base text-text-04"
            />
            {isStreaming ? (
              <Pressable
                onPress={handleStop}
                className="h-9 w-9 items-center justify-center rounded-full bg-status-error-05"
              >
                <Icon as={SvgStop} size={15} className="text-white" />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void handleSend()}
                disabled={draft.trim().length === 0}
                className={`h-9 w-9 items-center justify-center rounded-full ${
                  draft.trim().length > 0
                    ? "bg-action-link-05"
                    : "bg-background-tint-03"
                }`}
              >
                <Icon as={SvgSend} size={16} className="text-white" />
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      <ModelPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        personas={personas}
        activePersonaId={activePersona?.id ?? activePersonaId}
        onSelectPersona={(id) => {
          setActivePersona(id);
          startNewChat({ personaId: id });
        }}
        providers={llmData?.providers ?? []}
        selectedModel={selectedModel}
        onSelectModel={(model, label) => setSelectedModel(model, label)}
      />
    </SafeAreaView>
  );
}
