import "react-native-gesture-handler"; // must be first import
import "../global.css";

import { useEffect } from "react";
import { useColorScheme, View } from "react-native";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { vars } from "nativewind";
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
import { ToastHost } from "@/components/ui/ToastHost";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { AuthGate } from "@/components/auth/AuthGate";

void SplashScreen.preventAutoHideAsync().catch(() => {});

// RN can't flip CSS vars like web, so the active palette is supplied via NativeWind vars() and swapped on system scheme.
const lightTheme = vars(varsLight);
const darkTheme = vars(varsDark);

// Without a root boundary, a startup error leaves a blank white screen. It renders in place
// of RootLayout, so it supplies the theme vars itself.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const colorScheme = useColorScheme();
  const themeVars = colorScheme === "dark" ? darkTheme : lightTheme;
  return (
    <View
      style={themeVars}
      className="flex-1 items-center justify-center bg-background-neutral-00 p-24"
    >
      <Text font="heading-section" color="text-05" className="mb-8">
        Q.core ran into an error
      </Text>
      <Text font="main-ui-body" color="text-03" className="mb-20 text-center">
        {error?.message || "Unexpected startup error"}
      </Text>
      <Button onPress={retry}>Try again</Button>
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const themeVars = colorScheme === "dark" ? darkTheme : lightTheme;

  useEffect(() => {
    const unbindOnline = bindOnlineManager();
    const unbindFocus = bindAppStateFocus();

    // Fonts are embedded at build time (no runtime useFonts gate), so nothing to await before the first frame.
    void SplashScreen.hideAsync().catch(() => {});

    return () => {
      unbindOnline();
      unbindFocus();
    };
  }, []);

  return (
    <GestureHandlerRootView style={themeVars} className="flex-1">
      <KeyboardProvider>
        <SafeAreaProvider>
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{
              persister,
              maxAge: persistMaxAge,
              dehydrateOptions,
            }}
          >
            {/* PortalHost is the last child of the themed root so the sidebar overlay renders above all screens while inheriting the vars() theme + insets. */}
            <SidebarProvider>
              <StatusBar style="auto" />
              <AuthGate>
                <Stack screenOptions={{ headerShown: false }} />
              </AuthGate>
              <ToastHost />
              <PortalHost />
            </SidebarProvider>
          </PersistQueryClientProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
