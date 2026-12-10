import { useState } from "react";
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
import { useCreateProject, useProjects } from "@/hooks/useProjects";
import SvgFolder from "@/icons/folder";
import SvgPlus from "@/icons/plus";
import { useWorkspaceStore } from "@/state/workspace";

export default function ProjectsScreen() {
  const { data: projects = [], isPending } = useProjects();
  const createProject = useCreateProject();
  const [newName, setNewName] = useState("");
  const setActiveSession = useWorkspaceStore((s) => s.setActiveSession);
  const startNewChat = useWorkspaceStore((s) => s.startNewChat);

  async function handleCreate() {
    const trimmed = newName.trim();
    if (!trimmed || createProject.isPending) return;
    await createProject.mutateAsync(trimmed);
    setNewName("");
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
          Projects
        </Text>
        <View className="w-14" />
      </View>

      <View className="flex-row items-center gap-2 px-4 pt-3">
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="New project name..."
          placeholderTextColor="#888888"
          returnKeyType="done"
          onSubmitEditing={() => void handleCreate()}
          className="flex-1 rounded-xl border border-border-01 bg-background-tint-01 px-3.5 py-2.5 text-base text-text-04"
        />
        <Pressable
          onPress={() => void handleCreate()}
          disabled={!newName.trim() || createProject.isPending}
          className="flex-row items-center gap-1 rounded-xl bg-action-link-05 px-3.5 py-2.5 disabled:opacity-50"
        >
          <Icon as={SvgPlus} size={16} className="text-white" />
          <Text font="main-ui-action" className="text-white">
            Create
          </Text>
        </Pressable>
      </View>

      {isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView className="flex-1 px-4 py-4">
          {projects.length === 0 ? (
            <Text font="main-ui-body" className="py-8 text-center text-text-02">
              No projects yet. Create one above to organize chats and files.
            </Text>
          ) : (
            <View className="gap-3">
              {projects.map((project) => (
                <View
                  key={project.id}
                  className="rounded-2xl border border-border-01 bg-background-tint-01 p-4"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 flex-row items-center gap-2">
                      <Icon
                        as={SvgFolder}
                        size={18}
                        className="text-action-link-05"
                      />
                      <Text font="main-ui-action" className="text-text-04">
                        {project.name}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        startNewChat({ projectId: project.id });
                        router.replace("/");
                      }}
                      className="rounded-lg bg-background-neutral-00 px-2.5 py-1 active:bg-background-tint-02"
                    >
                      <Text font="secondary-action" className="text-text-04">
                        + Chat
                      </Text>
                    </Pressable>
                  </View>

                  {project.description ? (
                    <Text
                      font="secondary-body"
                      className="mt-1 text-text-03"
                    >
                      {project.description}
                    </Text>
                  ) : null}

                  {project.chat_sessions.length > 0 ? (
                    <View className="mt-3 gap-1.5 border-t border-border-01 pt-2.5">
                      {project.chat_sessions.slice(0, 5).map((chat) => (
                        <Pressable
                          key={chat.id}
                          onPress={() => {
                            setActiveSession(chat.id);
                            router.replace("/");
                          }}
                          className="rounded-lg px-2 py-1.5 active:bg-background-tint-02"
                        >
                          <Text
                            font="secondary-body"
                            numberOfLines={1}
                            className="text-text-03"
                          >
                            {chat.name || "Untitled chat"}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
