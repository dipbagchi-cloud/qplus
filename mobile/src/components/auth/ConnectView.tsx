import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { router, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { apiFetch } from "@/api/client";
import { getErrorMessage } from "@/api/errors";
import type { AuthTypeMetadata } from "@/api/types";
import { Text } from "@/components/ui/text";
import SvgQCoreLogo from "@/icons/qcore-logo";
import { useSession } from "@/state/session";

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function ConnectView() {
  const pathname = usePathname();
  const existingUrl = useSession((s) => s.serverUrl);
  const setServerUrl = useSession((s) => s.setServerUrl);

  const [urlInput, setUrlInput] = useState(existingUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  async function handleConnect() {
    setError(null);
    const normalized = normalizeUrl(urlInput);
    if (!normalized) {
      setError("Enter a valid URL starting with http:// or https://");
      return;
    }

    setConnecting(true);
    const previousUrl = useSession.getState().serverUrl;
    try {
      // Persist provisionally so apiFetch resolves against the target instance.
      setServerUrl(normalized);
      await apiFetch<AuthTypeMetadata>("/api/auth/type", { auth: false });
      if (pathname !== "/") {
        router.replace("/");
      }
    } catch (err) {
      setServerUrl(previousUrl);
      setError(
        getErrorMessage(
          err,
          `Could not reach ${normalized}. Verify the URL and network connection.`,
        ),
      );
    } finally {
      setConnecting(false);
    }
  }

  return (
    <SafeAreaView
      style={{ flex: 1 }}
      className="flex-1 bg-background-neutral-00"
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 justify-center px-6"
      >
        <View className="mx-auto w-full max-w-md">
          <View className="mb-8 items-center">
            <SvgQCoreLogo size={52} />
            <Text font="heading-h1" className="mt-4 text-text-04">
              q.core
            </Text>
            <Text font="secondary-body" className="mt-1 text-text-02">
              Powered by arQuon
            </Text>
          </View>

          <View className="rounded-2xl border border-border-01 bg-background-tint-01 p-5">
            <Text font="heading-h3" className="text-text-04">
              Connect to Workspace
            </Text>
            <Text font="secondary-body" className="mt-1 text-text-03">
              Enter the URL of your Q.core server (cloud or self-hosted).
            </Text>

            <Text font="figure-small-label" className="mb-1.5 mt-4 text-text-02">
              SERVER URL
            </Text>
            <TextInput
              value={urlInput}
              onChangeText={(text) => {
                setUrlInput(text);
                if (error) setError(null);
              }}
              placeholder="https://qcore.yourcompany.com"
              placeholderTextColor="#888888"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={() => void handleConnect()}
              className="rounded-xl border border-border-01 bg-background-neutral-00 px-3.5 py-3 text-base text-text-04"
            />

            {error ? (
              <Text font="secondary-body" className="mt-2 text-status-error-05">
                {error}
              </Text>
            ) : null}

            <Pressable
              onPress={() => void handleConnect()}
              disabled={connecting}
              className="mt-5 items-center rounded-xl bg-action-link-05 py-3.5 active:opacity-90 disabled:opacity-60"
            >
              {connecting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text font="main-ui-action" className="text-white">
                  Connect
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
