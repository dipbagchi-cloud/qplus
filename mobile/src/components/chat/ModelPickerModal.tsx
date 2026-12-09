import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type {
  LLMOverride,
  LLMProviderDescriptor,
  MinimalPersonaSnapshot,
} from "@/api/types";
import { Icon } from "@/components/ui/icon";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import SvgCheck from "@/icons/check";

interface ModelPickerModalProps {
  visible: boolean;
  onClose: () => void;
  personas: MinimalPersonaSnapshot[];
  activePersonaId: number;
  onSelectPersona: (personaId: number) => void;
  providers: LLMProviderDescriptor[];
  selectedModel: LLMOverride | null;
  onSelectModel: (model: LLMOverride | null, label: string | null) => void;
}

export function ModelPickerModal({
  visible,
  onClose,
  personas,
  activePersonaId,
  onSelectPersona,
  providers,
  selectedModel,
  onSelectModel,
}: ModelPickerModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView className="flex-1 bg-background-neutral-00">
        <View className="flex-row items-center justify-between border-b border-border-01 px-4 py-3">
          <Text font="heading-h3" className="text-text-04">
            Assistant & Model
          </Text>
          <Pressable
            onPress={onClose}
            className="rounded-lg bg-background-tint-02 px-3 py-1.5 active:bg-background-tint-03"
          >
            <Text font="main-ui-action" className="text-text-04">
              Done
            </Text>
          </Pressable>
        </View>

        <ScrollView className="flex-1 px-4 py-4">
          <Text font="figure-small-label" className="mb-2 text-text-02">
            AGENTS
          </Text>
          <View className="mb-5 gap-1.5">
            {personas.map((persona) => {
              const selected = persona.id === activePersonaId;
              return (
                <Pressable
                  key={persona.id}
                  onPress={() => {
                    onSelectPersona(persona.id);
                    onClose();
                  }}
                  className={`flex-row items-center justify-between rounded-xl border px-3.5 py-3 ${
                    selected
                      ? "border-action-link-05 bg-background-tint-01"
                      : "border-border-01 bg-background-neutral-00"
                  }`}
                >
                  <View className="flex-1 pr-3">
                    <Text font="main-ui-action" className="text-text-04">
                      {persona.name}
                    </Text>
                    {persona.description ? (
                      <Text
                        font="secondary-body"
                        numberOfLines={2}
                        className="mt-0.5 text-text-03"
                      >
                        {persona.description}
                      </Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <Icon
                      as={SvgCheck}
                      size={18}
                      className="text-action-link-05"
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <Separator className="mb-4" />

          <Text font="figure-small-label" className="mb-2 text-text-02">
            MODELS
          </Text>
          <Pressable
            onPress={() => {
              onSelectModel(null, null);
              onClose();
            }}
            className={`mb-3 flex-row items-center justify-between rounded-xl border px-3.5 py-3 ${
              selectedModel === null
                ? "border-action-link-05 bg-background-tint-01"
                : "border-border-01 bg-background-neutral-00"
            }`}
          >
            <Text font="main-ui-action" className="text-text-04">
              Workspace Default
            </Text>
            {selectedModel === null ? (
              <Icon as={SvgCheck} size={18} className="text-action-link-05" />
            ) : null}
          </Pressable>

          {providers.map((provider) => {
            const visibleModels = provider.model_configurations.filter(
              (m) => m.is_visible,
            );
            if (visibleModels.length === 0) return null;
            return (
              <View key={provider.id} className="mb-4">
                <Text font="secondary-body" className="mb-1.5 text-text-02">
                  {provider.provider_display_name || provider.provider}
                </Text>
                <View className="gap-1.5">
                  {visibleModels.map((model) => {
                    const label =
                      model.custom_display_name ||
                      model.display_name ||
                      model.name;
                    const isSelected =
                      selectedModel?.model_provider === provider.provider &&
                      selectedModel?.model_version === model.name;
                    return (
                      <Pressable
                        key={`${provider.id}-${model.name}`}
                        onPress={() => {
                          onSelectModel(
                            {
                              model_provider: provider.provider,
                              model_version: model.name,
                            },
                            label,
                          );
                          onClose();
                        }}
                        className={`flex-row items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                          isSelected
                            ? "border-action-link-05 bg-background-tint-01"
                            : "border-border-01 bg-background-neutral-00"
                        }`}
                      >
                        <Text font="main-ui-body" className="text-text-04">
                          {label}
                        </Text>
                        {isSelected ? (
                          <Icon
                            as={SvgCheck}
                            size={16}
                            className="text-action-link-05"
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
