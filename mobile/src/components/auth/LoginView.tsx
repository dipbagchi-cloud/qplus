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

import { visibleProviders } from "@/api/auth/providers";
import { useAuthConfig } from "@/api/auth/useAuthConfig";
import { useEmailLogin } from "@/api/auth/useEmailLogin";
import { getErrorMessage } from "@/api/errors";
import { Text } from "@/components/ui/text";
import SvgQCoreLogo from "@/icons/qcore-logo";
import { useSession } from "@/state/session";

export function LoginView() {
  const pathname = usePathname();
  const serverUrl = useSession((s) => s.serverUrl);
  const setServerUrl = useSession((s) => s.setServerUrl);
  const { data: authConfig, isPending: isLoadingConfig } = useAuthConfig();
  const emailLogin = useEmailLogin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const providers = visibleProviders(authConfig);
  const supportsPassword = providers.some((p) => p.kind === "password");

  async function handleSignIn() {
    setLocalError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalError("Please enter both your email and password.");
      return;
    }

    try {
      await emailLogin.mutateAsync({ email: trimmedEmail, password });
      if (pathname !== "/") {
        router.replace("/");
      }
    } catch (err) {
      setLocalError(getErrorMessage(err, "Invalid email or password."));
    }
  }

  function handleSwitchServer() {
    setServerUrl(null);
    if (pathname !== "/") {
      router.replace("/");
    }
  }

  const displayError =
    localError ??
    (emailLogin.error
      ? getErrorMessage(emailLogin.error, "Sign-in failed.")
      : null);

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
            <SvgQCoreLogo size={48} />
            <Text font="heading-h2" className="mt-4 text-text-04">
              Sign in to Q.core
            </Text>
            <Text
              font="secondary-body"
              numberOfLines={1}
              className="mt-1 text-text-02"
            >
              {serverUrl ?? ""}
            </Text>
          </View>

          <View className="rounded-2xl border border-border-01 bg-background-tint-01 p-5">
            {isLoadingConfig ? (
              <View className="items-center py-6">
                <ActivityIndicator />
                <Text font="secondary-body" className="mt-2 text-text-02">
                  Checking authentication methods...
                </Text>
              </View>
            ) : supportsPassword ? (
              <>
                <Text font="figure-small-label" className="mb-1.5 text-text-02">
                  EMAIL
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@company.com"
                  placeholderTextColor="#888888"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  className="mb-4 rounded-xl border border-border-01 bg-background-neutral-00 px-3.5 py-3 text-base text-text-04"
                />

                <Text font="figure-small-label" className="mb-1.5 text-text-02">
                  PASSWORD
                </Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor="#888888"
                  secureTextEntry
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSignIn()}
                  className="rounded-xl border border-border-01 bg-background-neutral-00 px-3.5 py-3 text-base text-text-04"
                />

                {displayError ? (
                  <Text
                    font="secondary-body"
                    className="mt-3 text-status-error-05"
                  >
                    {displayError}
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => void handleSignIn()}
                  disabled={emailLogin.isPending}
                  className="mt-5 items-center rounded-xl bg-action-link-05 py-3.5 active:opacity-90 disabled:opacity-60"
                >
                  {emailLogin.isPending ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text font="main-ui-action" className="text-white">
                      Sign In
                    </Text>
                  )}
                </Pressable>
              </>
            ) : (
              <View className="py-2">
                <Text font="main-ui-body" className="text-text-03">
                  This Q.core instance uses {authConfig?.auth_type ?? "SSO"}{" "}
                  authentication. Mobile email/password sign-in is disabled on
                  this server.
                </Text>
              </View>
            )}
          </View>

          <Pressable
            onPress={handleSwitchServer}
            className="mt-5 items-center py-2"
          >
            <Text font="main-ui-action" className="text-action-link-05">
              Switch Server
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
