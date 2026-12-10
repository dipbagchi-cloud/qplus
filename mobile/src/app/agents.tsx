import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { usePersonas } from "@/hooks/usePersonas";
import SvgSearch from "@/icons/search";
import SvgSparkles from "@/icons/sparkles";
import { useWorkspaceStore } from "@/state/workspace";

export default function AgentsScreen() {
  const { data: personas = [], isPending } = usePersonas();
  const [query, setQuery] = useState("");
  const startNewChat = useWorkspaceStore((s) => s.startNewChat);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return personas;
    return personas.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }, [personas, query]);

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
          Agents
        </Text>
        <View className="w-14" />
      </View>

      <View className="px-4 pt-3">
        <View className="flex-row items-center gap-2 rounded-xl border border-border-01 bg-background-tint-01 px-3 py-2.5">
          <Icon as={SvgSearch} size={16} className="text-text-02" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search agents..."
            placeholderTextColor="#888888"
            className="flex-1 text-base text-text-04"
          />
        </View>
      </View>

      {isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView className="flex-1 px-4 py-4">
          <View className="gap-2.5">
            {filtered.map((agent) => (
              <Pressable
                key={agent.id}
                onPress={() => {
                  startNewChat({ personaId: agent.id });
                  router.replace("/");
                }}
                className="rounded-2xl border border-border-01 bg-background-tint-01 p-4 active:bg-background-tint-02"
              >
                <View className="flex-row items-center gap-2">
                  <Icon
                    as={SvgSparkles}
                    size={16}
                    className="text-action-link-05"
                  />
                  <Text font="main-ui-action" className="text-text-04">
                    {agent.name}
                  </Text>
                </View>
                {agent.description ? (
                  <Text
                    font="secondary-body"
                    className="mt-1.5 text-text-03"
                  >
                    {agent.description}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
