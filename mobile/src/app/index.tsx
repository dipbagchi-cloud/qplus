import { ActivityIndicator, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { isAuthError } from "@/api/errors";
import { ConnectView } from "@/components/auth/ConnectView";
import { LoginView } from "@/components/auth/LoginView";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { QCoreSidebar } from "@/components/sidebar/QCoreSidebar";
import { Text } from "@/components/ui/text";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import SvgQCoreLogo from "@/icons/qcore-logo";
import { useSession } from "@/state/session";

export default function HomeScreen() {
  const serverUrl = useSession((s) => s.serverUrl);
  const setServerUrl = useSession((s) => s.setServerUrl);
  const { data: user, error, isPending, refetch } = useCurrentUser();

  if (!serverUrl) {
    return <ConnectView />;
  }

  if (isPending) {
    return (
      <SafeAreaView
        style={{ flex: 1 }}
        className="flex-1 items-center justify-center bg-background-neutral-00 px-6"
      >
        <SvgQCoreLogo size={48} />
        <ActivityIndicator className="mt-4" />
        <Text font="secondary-body" className="mt-2 text-text-02">
          Connecting to Q.core...
        </Text>
      </SafeAreaView>
    );
  }

  if (error) {
    if (isAuthError(error)) {
      return <LoginView />;
    }

    return (
      <SafeAreaView
        style={{ flex: 1 }}
        className="flex-1 items-center justify-center bg-background-neutral-00 px-6"
      >
        <SvgQCoreLogo size={44} />
        <Text font="heading-h3" className="mt-4 text-center text-text-04">
          Unable to reach server
        </Text>
        <Text font="main-ui-body" className="mt-1.5 text-center text-text-03">
          {error.message}
        </Text>
        <View className="mt-6 w-full max-w-xs gap-2.5">
          <Pressable
            onPress={() => void refetch()}
            className="items-center rounded-xl bg-action-link-05 py-3 active:opacity-90"
          >
            <Text font="main-ui-action" className="text-white">
              Retry Connection
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setServerUrl(null)}
            className="items-center rounded-xl border border-border-01 bg-background-tint-01 py-3 active:bg-background-tint-02"
          >
            <Text font="main-ui-action" className="text-text-04">
              Change Server URL
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  return (
    <View style={{ flex: 1 }} className="flex-1 bg-background-neutral-00">
      <ChatWorkspace />
      <QCoreSidebar />
    </View>
  );
}
