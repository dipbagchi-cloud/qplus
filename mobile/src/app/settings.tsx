import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLogout } from "@/api/auth/useLogout";
import { Icon } from "@/components/ui/icon";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import SvgLogout from "@/icons/logout";
import SvgServer from "@/icons/server";
import { useSession } from "@/state/session";

export default function SettingsScreen() {
  const serverUrl = useSession((s) => s.serverUrl);
  const { data: user } = useCurrentUser();
  const logout = useLogout();

  async function handleLogout() {
    await logout.mutateAsync();
    router.replace("/");
  }

  return (
    <SafeAreaView
      style={{ flex: 1 }}
      className="flex-1 bg-background-neutral-00"
    >
      <View className="flex-row items-center justify-between border-b border-border-01 px-4 py-3">
        <Pressable
          onPress={() => router.back()}
          className="rounded-lg bg-background-tint-01 px-3 py-1.5 active:bg-background-tint-02"
        >
          <Text font="main-ui-action" className="text-text-04">
            Back
          </Text>
        </Pressable>
        <Text font="heading-h3" className="text-text-04">
          Settings
        </Text>
        <View className="w-14" />
      </View>

      <ScrollView className="flex-1 px-4 py-5">
        <Text font="figure-small-label" className="mb-2 text-text-02">
          ACCOUNT
        </Text>
        <View className="mb-6 rounded-2xl border border-border-01 bg-background-tint-01 p-4">
          <Text font="main-ui-action" className="text-text-04">
            {user?.email ?? "Signed out"}
          </Text>
          {user?.role ? (
            <Text font="secondary-body" className="mt-0.5 text-text-02">
              Role: {user.role}
            </Text>
          ) : null}
        </View>

        <Text font="figure-small-label" className="mb-2 text-text-02">
          WORKSPACE SERVER
        </Text>
        <View className="mb-6 rounded-2xl border border-border-01 bg-background-tint-01 p-4">
          <View className="flex-row items-center gap-2">
            <Icon as={SvgServer} size={16} className="text-text-03" />
            <Text
              font="main-ui-body"
              numberOfLines={1}
              className="flex-1 text-text-04"
            >
              {serverUrl ?? "Not configured"}
            </Text>
          </View>
          <Separator className="my-3" />
          <Pressable
            onPress={() => router.push("/connect")}
            className="items-center rounded-xl border border-border-01 bg-background-neutral-00 py-2.5 active:bg-background-tint-02"
          >
            <Text font="main-ui-action" className="text-text-04">
              Switch Server
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => void handleLogout()}
          disabled={logout.isPending}
          className="flex-row items-center justify-center gap-2 rounded-xl border border-status-error-05/30 bg-status-error-00 py-3.5 active:opacity-80"
        >
          {logout.isPending ? (
            <ActivityIndicator />
          ) : (
            <>
              <Icon as={SvgLogout} size={16} className="text-status-error-05" />
              <Text font="main-ui-action" className="text-status-error-05">
                Sign Out
              </Text>
            </>
          )}
        </Pressable>

        <Text
          font="secondary-body"
          className="mt-8 text-center text-text-02"
        >
          Q.core Mobile · Powered by arQuon
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
