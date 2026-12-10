import 'intl-pluralrules';
import '@/i18n';

import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient } from '@/api/queryClient';
import { AnimatedSplash } from '@/components/AnimatedSplash';
import { PillButton } from '@/components/PillButton';
import { env } from '@/config/env';
import { ApiServerSheet } from '@/features/session/ApiServerSheet';
import { ErrorView } from '@/components/StateView';
import { ToastHost } from '@/components/Toast';
import { ConfettiHost } from '@/components/Confetti';
import { OfflineBanner } from '@/features/offline/OfflineBanner';
import { syncPushTokenIfGranted } from '@/features/push/push';
import { ForceUpdateGate } from '@/features/update/ForceUpdateGate';
import { useNotificationRouting } from '@/features/push/useNotificationRouting';
import { useRealtime } from '@/features/realtime/hooks';
import { AgeGate } from '@/features/session/AgeGate';
import { bootstrapSession } from '@/features/session/auth';
import { WidgetSync } from '@/features/widget/useWidgetSync';
import { useSessionStore } from '@/stores/session';
import { fontAssets, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const { t } = useTranslation();
  const { colors, fonts, isDark } = useTheme();
  const status = useSessionStore((s) => s.status);
  const onboarded = useSessionStore((s) => s.onboarded);
  const fontsReady = fontsLoaded || fontError !== null;
  const ready = fontsReady && status !== 'loading';
  const [splashDone, setSplashDone] = useState(false);
  const [serverSheet, setServerSheet] = useState(false);
  const endSplash = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    void bootstrapSession();
  }, []);

  useEffect(() => {
    if (fontError) console.warn('[fonts] failed to load', fontError);
  }, [fontError]);

  // Root view behind every screen (keyboard, transitions, modals) follows the theme.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined);
  }, [colors.bg]);

  useEffect(() => {
    if (status === 'ready') void syncPushTokenIfGranted();
  }, [status]);

  // Session couldn't start (e.g. launched offline) → try again by itself as soon as the connection is back.
  useEffect(() => {
    if (status !== 'error') return;
    return onlineManager.subscribe((online) => {
      if (online) void bootstrapSession();
    });
  }, [status]);

  useNotificationRouting(ready && status === 'ready');
  useRealtime(status === 'ready');

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <NavigationBar style={isDark ? 'light' : 'dark'} />
          {status === 'error' ? (
            <View style={{ flex: 1, backgroundColor: colors.bg }}>
              <ErrorView error={null} onRetry={() => void bootstrapSession()} />
              {/* Test builds: the PC's LAN IP may have changed — let the tester point the app at the server. */}
              {!env.isProduction ? (
                <View style={{ paddingHorizontal: 24, paddingBottom: 32 }}>
                  <PillButton variant="ghost" size="sm" label={t('devServer.change', { url: env.apiUrl })} onPress={() => setServerSheet(true)} />
                </View>
              ) : null}
              <ApiServerSheet visible={serverSheet} onClose={() => setServerSheet(false)} onSaved={() => void bootstrapSession()} />
            </View>
          ) : (
            <>
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: colors.bg },
                  headerTintColor: colors.text,
                  headerTitleStyle: { fontFamily: fonts.displayBold, color: colors.text },
                  headerShadowVisible: false,
                  headerBackButtonDisplayMode: 'minimal',
                  contentStyle: { backgroundColor: colors.bg },
                }}
              >
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
                <Stack.Screen name="create" options={{ title: t('create.title') }} />
                <Stack.Screen name="join" options={{ title: t('join.title') }} />
                <Stack.Screen name="j/[code]" options={{ title: t('join.title') }} />
                <Stack.Screen name="push-prompt" options={{ headerShown: false, gestureEnabled: false }} />
                <Stack.Screen name="group/[id]/index" options={{ title: t('group.title') }} />
                <Stack.Screen name="group/[id]/history" options={{ title: t('history.title') }} />
                <Stack.Screen name="group/[id]/question/[qid]" options={{ title: '' }} />
                <Stack.Screen name="group/[id]/recap/[recapId]" options={{ headerShown: false, animation: 'fade_from_bottom' }} />
                <Stack.Screen name="group/[id]/year-recap/[recapId]" options={{ headerShown: false, animation: 'fade_from_bottom' }} />
                <Stack.Screen name="group/[id]/awards/[awardId]" options={{ title: t('awards.title') }} />
                <Stack.Screen name="group/[id]/member/[userId]" options={{ title: t('memberCard.title') }} />
                <Stack.Screen name="group/[id]/pack/[slug]" options={{ title: t('packs.title') }} />
                <Stack.Screen name="group/[id]/quick/index" options={{ title: t('quick.title') }} />
                <Stack.Screen name="group/[id]/quick/[gameId]" options={{ title: t('quick.title') }} />
                <Stack.Screen name="group/[id]/photo/[challengeId]" options={{ title: t('photo.title') }} />
                <Stack.Screen name="coins" options={{ title: t('coins.title') }} />
                <Stack.Screen name="support/index" options={{ title: t('support.title') }} />
                <Stack.Screen name="support/new" options={{ title: t('support.new.title') }} />
                <Stack.Screen name="support/[id]" options={{ title: t('support.thread.title') }} />
                <Stack.Screen name="delete-account" options={{ title: t('deleteAccount.title') }} />
              </Stack>
              {!onboarded ? <AgeGate /> : null}
              <ConfettiHost />
              <ToastHost />
              {/* Blocking "Update required" (GET /v1/config → minAppVersion); never blocks without a loaded config. */}
              <ForceUpdateGate />
              <OfflineBanner />
              {/* Home-screen widgets (PLAN.md §3.18): keeps the shared widget store in sync; renders nothing. */}
              <WidgetSync />
            </>
          )}
          {/* Hides the native splash on its first frame (same picture), then animates into the app. */}
          {!splashDone ? <AnimatedSplash onDone={endSplash} /> : null}
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
