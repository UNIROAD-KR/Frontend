import { ChatListSettingsProvider } from "@/components/chat/chat-list-settings";
import { DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { useAppFonts } from "@/hooks/use-app-fonts";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";
import "react-native-reanimated";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  registerDeviceForPushNotifications,
  requestNotificationPermission,
  subscribeToFcmTokenRefresh,
  subscribeToForegroundPushNotifications,
} from "@/src/notifications/push";
import { FadeToastHost } from "@/components/ui/fade-toast";

if (Platform.OS !== "web") {
  void SplashScreen.preventAutoHideAsync().catch(() => undefined);
}

const queryClient = new QueryClient();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      if (fontError) console.error("Pretendard 폰트 로딩 실패:", fontError);
      if (Platform.OS !== "web")
        void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (Platform.OS !== "web") {
      requestNotificationPermission().catch((error) => {
        console.log("알림 권한 요청 실패:", error.message);
      });
    }

    const unsubscribeForeground = subscribeToForegroundPushNotifications();
    const unsubscribeTokenRefresh = subscribeToFcmTokenRefresh();

    registerDeviceForPushNotifications().catch((error) => {
      console.log("FCM 토큰 등록 실패:", error.response?.data || error.message);
    });

    return () => {
      unsubscribeForeground();
      unsubscribeTokenRefresh();
    };
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={DefaultTheme}>
        <ChatListSettingsProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "slide_from_right",
              gestureEnabled: true,
              fullScreenGestureEnabled: true,
            }}
          >
            <Stack.Screen name="login" />
            <Stack.Screen
              name="market/ticket-preview"
              options={{ animation: "slide_from_right" }}
            />
            <Stack.Screen
              name="market/write"
              options={{ animation: "slide_from_right", gestureEnabled: false }}
            />
            <Stack.Screen
              name="market/ticket-write"
              options={{ animation: "slide_from_right" }}
            />
            <Stack.Screen
              name="signup"
              options={{
                gestureEnabled: true,
                fullScreenGestureEnabled: true,
              }}
            />
            <Stack.Screen name="signup-success" />
            <Stack.Screen name="verification-consent" />
            <Stack.Screen name="verification" />
            <Stack.Screen name="verification-complete" />
            <Stack.Screen name="onboarding/consent" />
            <Stack.Screen name="onboarding/profile-setup" />
            <Stack.Screen name="onboarding/nickname" />
            <Stack.Screen name="onboarding/profile" />
            <Stack.Screen name="onboarding/university" />
            <Stack.Screen name="onboarding/country" />
            <Stack.Screen name="onboarding/interests" />
            <Stack.Screen name="onboarding/dispatched-country" />
            <Stack.Screen name="onboarding/dispatched-interests" />
            <Stack.Screen name="onboarding/complete" />
            <Stack.Screen
              name="(tabs)"
              options={{
                gestureEnabled: false,
                fullScreenGestureEnabled: false,
              }}
            />
            <Stack.Screen name="liked-posts" />
            <Stack.Screen name="profile-posts" />
            <Stack.Screen name="account-settings" />
            <Stack.Screen name="notification-settings" />
            <Stack.Screen
              name="notifications"
              options={{ animation: "slide_from_right" }}
            />
            <Stack.Screen name="more-menu" />
            <Stack.Screen name="modal" options={{ presentation: "modal" }} />
            <Stack.Screen
              name="sns-signup"
              options={{
                gestureEnabled: true,
                fullScreenGestureEnabled: true,
              }}
            />
            <Stack.Screen name="id-login" />
          </Stack>
        </ChatListSettingsProvider>
        <FadeToastHost />

        <StatusBar style="dark" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
