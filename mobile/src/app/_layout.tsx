import "react-native-gesture-handler"; // must be first import
import "../global.css";

import { useEffect } from "react";
import { Pressable, Text as RNText, useColorScheme, View } from "react-native";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { cssInterop, vars } from "nativewind";
import { varsLight, varsDark } from "@onyx-ai/shared/native";
import { PortalHost } from "@rn-primitives/portal";

import {
  dehydrateOptions,
  persister,
  persistMaxAge,
  queryClient,
} from "@/query/client";
import { bindAppStateFocus } from "@/query/focus";
import { bindOnlineManager } from "@/query/online";
import { SidebarProvider } from "@/components/sidebar";

// Ensure SafeAreaView from react-native-safe-area-context accepts NativeWind className.
cssInterop(SafeAreaView, { className: "style" });

// Show the native Q.core splash until the first frame is ready, then reveal the app.
void SplashScreen.preventAutoHideAsync().catch(() => {});

const lightTheme = vars(varsLight);
const darkTheme = vars(varsDark);

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#FAF9F6",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <RNText
        style={{
          fontSize: 18,
          fontWeight: "600",
          color: "#141414",
          marginBottom: 8,
        }}
      >
        Q.core ran into an error
      </RNText>
      <RNText
        style={{
          fontSize: 14,
          color: "#4B5563",
          textAlign: "center",
          marginBottom: 20,
        }}
      >
        {error?.message || "Unexpected startup error"}
      </RNText>
      <Pressable
        onPress={retry}
        style={{
          backgroundColor: "#343CED",
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 12,
        }}
      >
        <RNText style={{ color: "#FFFFFF", fontWeight: "600" }}>
          Try Again
        </RNText>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const themeVars = colorScheme === "dark" ? darkTheme : lightTheme;
  const fallbackBg = colorScheme === "dark" ? "#0B0C12" : "#FFFFFF";

  useEffect(() => {
    const unbindOnline = bindOnlineManager();
    const unbindFocus = bindAppStateFocus();
    void SplashScreen.hideAsync().catch(() => {});

    return () => {
      unbindOnline();
      unbindFocus();
    };
  }, []);

  return (
    <GestureHandlerRootView
      style={[themeVars, { flex: 1, backgroundColor: fallbackBg }]}
    >
      <SafeAreaProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            maxAge: persistMaxAge,
            dehydrateOptions,
          }}
        >
          <SidebarProvider>
            <StatusBar style="auto" />
            <Stack screenOptions={{ headerShown: false }} />
            <PortalHost />
          </SidebarProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
