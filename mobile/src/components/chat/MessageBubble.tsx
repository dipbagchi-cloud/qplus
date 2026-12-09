import { useState } from "react";
import { Linking, Pressable, View } from "react-native";

import type { ChatMessageDetail } from "@/api/types";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import SvgChevronDown from "@/icons/chevron-down";
import SvgThumbsDown from "@/icons/thumbs-down";
import SvgThumbsUp from "@/icons/thumbs-up";

interface MessageBubbleProps {
  message: ChatMessageDetail;
  isStreaming?: boolean;
  onFeedback?: (messageId: number, isPositive: boolean | null) => void;
}

export function MessageBubble({
  message,
  isStreaming = false,
  onFeedback,
}: MessageBubbleProps) {
  const [showReasoning, setShowReasoning] = useState(false);
  const isUser = message.message_type === "user";

  if (isUser) {
    return (
      <View className="mb-4 items-end px-4">
        <View className="max-w-[85%] rounded-2xl rounded-br-sm bg-background-tint-02 px-4 py-3">
          <Text font="main-content-body" className="text-text-04">
            {message.message}
          </Text>
        </View>
      </View>
    );
  }

  const docs = message.context_docs ?? [];
  const hasFeedbackHandler =
    onFeedback != null && message.message_id > 0 && !isStreaming;

  return (
    <View className="mb-5 px-4">
      {message.model_display_name ? (
        <Text font="figure-small-label" className="mb-1 text-text-02">
          {message.model_display_name}
        </Text>
      ) : null}

      {message.reasoning_tokens ? (
        <Pressable
          onPress={() => setShowReasoning((prev) => !prev)}
          className="mb-2 flex-row items-center gap-1.5 self-start rounded-lg bg-background-tint-01 px-2.5 py-1.5 active:bg-background-tint-02"
        >
          <Text font="secondary-body" className="text-text-03">
            {showReasoning ? "Hide reasoning" : "Show reasoning"}
          </Text>
          <Icon as={SvgChevronDown} size={14} className="text-text-03" />
        </Pressable>
      ) : null}

      {showReasoning && message.reasoning_tokens ? (
        <View className="mb-2 rounded-xl border border-border-01 bg-background-tint-01 p-3">
          <Text font="secondary-body" className="text-text-02">
            {message.reasoning_tokens}
          </Text>
        </View>
      ) : null}

      {message.error ? (
        <View className="rounded-xl border border-status-error-05/30 bg-status-error-00 px-3 py-2.5">
          <Text font="main-ui-body" className="text-status-error-05">
            {message.error}
          </Text>
        </View>
      ) : (
        <Text font="main-content-body" className="text-text-04" selectable>
          {message.message}
          {isStreaming ? " ▍" : ""}
        </Text>
      )}

      {docs.length > 0 ? (
        <View className="mt-3 flex-row flex-wrap gap-1.5">
          {docs.slice(0, 6).map((doc, idx) => {
            const label =
              doc.semantic_identifier || doc.document_id || `Source ${idx + 1}`;
            return (
              <Pressable
                key={`${doc.document_id}-${idx}`}
                onPress={() => {
                  if (doc.link) {
                    void Linking.openURL(doc.link);
                  }
                }}
                className="max-w-[220px] rounded-lg border border-border-01 bg-background-tint-01 px-2.5 py-1 active:bg-background-tint-02"
              >
                <Text
                  font="secondary-body"
                  numberOfLines={1}
                  className="text-text-03"
                >
                  [{idx + 1}] {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {hasFeedbackHandler ? (
        <View className="mt-2 flex-row items-center gap-2">
          <Pressable
            onPress={() =>
              onFeedback(
                message.message_id,
                message.current_feedback === "like" ? null : true,
              )
            }
            hitSlop={6}
            className="rounded-lg p-1.5 active:bg-background-tint-02"
          >
            <Icon
              as={SvgThumbsUp}
              size={14}
              className={
                message.current_feedback === "like"
                  ? "text-action-link-05"
                  : "text-text-02"
              }
            />
          </Pressable>
          <Pressable
            onPress={() =>
              onFeedback(
                message.message_id,
                message.current_feedback === "dislike" ? null : false,
              )
            }
            hitSlop={6}
            className="rounded-lg p-1.5 active:bg-background-tint-02"
          >
            <Icon
              as={SvgThumbsDown}
              size={14}
              className={
                message.current_feedback === "dislike"
                  ? "text-status-error-05"
                  : "text-text-02"
              }
            />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
