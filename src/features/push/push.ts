/**
 * Push notifications (PLAN.md §8) via Expo Notifications.
 * Permission is asked only after creating/joining a group (see app/push-prompt.tsx).
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { registerDevice } from '@/api/generated/endpoints/me/me';
import { appVersion, currentLocale } from '@/features/session/auth';

/** Question whose chat is on screen right now — its chat pushes aren't shown as banners. */
let viewingQuestionId: string | null = null;

export function setViewingQuestion(questionId: string | null): void {
  viewingQuestionId = questionId;
}

/** Support ticket open on screen right now — its reply pushes aren't shown as banners (the thread updates live). */
let viewingTicketId: string | null = null;

export function setViewingSupportTicket(ticketId: string | null): void {
  viewingTicketId = ticketId;
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as Record<string, unknown> | undefined;
    const silent =
      (data?.type === 'chat' && !!viewingQuestionId && data.questionId === viewingQuestionId) ||
      (data?.type === 'support' && !!viewingTicketId && data.ticketId === viewingTicketId);
    return {
      shouldShowBanner: !silent,
      shouldShowList: !silent,
      shouldPlaySound: false,
      shouldSetBadge: false,
    };
  },
});

export type PushPermission = 'granted' | 'undetermined' | 'denied';

let channelReady = false;

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelReady) return;
  // Expo push messages without a channelId land in the "default" channel.
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Spillit',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
  });
  channelReady = true;
}

function getProjectId(): string | undefined {
  const fromExtra = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return fromExtra ?? Constants.easConfig?.projectId ?? undefined;
}

export async function getPushPermission(): Promise<{ status: PushPermission; canAskAgain: boolean }> {
  const res = await Notifications.getPermissionsAsync();
  const status: PushPermission = res.granted ? 'granted' : res.status === 'undetermined' ? 'undetermined' : 'denied';
  return { status, canAskAgain: res.canAskAgain };
}

/** Gets the Expo push token and sends it to the backend. Silently skips simulators / missing projectId. */
async function syncPushToken(): Promise<void> {
  if (!Device.isDevice) return;
  const projectId = getProjectId();
  if (!projectId) {
    console.warn('[push] no EAS projectId configured — skipping push token registration');
    return;
  }
  const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId });
  await registerDevice({ pushToken, appVersion: appVersion(), locale: currentLocale() });
}

/** Asks for permission (if still possible) and registers the token. Returns the final permission. */
export async function requestPushPermission(): Promise<PushPermission> {
  try {
    await ensureAndroidChannel();
    let { status, canAskAgain } = await getPushPermission();
    if (status !== 'granted' && canAskAgain) {
      const res = await Notifications.requestPermissionsAsync();
      status = res.granted ? 'granted' : 'denied';
      canAskAgain = res.canAskAgain;
    }
    if (status === 'granted') await syncPushToken();
    return status;
  } catch (err) {
    console.warn('[push] permission/registration failed', err);
    return 'denied';
  }
}

/** On launch: refresh the token on the backend if permission was already granted earlier. */
export async function syncPushTokenIfGranted(): Promise<void> {
  try {
    await ensureAndroidChannel();
    const { status } = await getPushPermission();
    if (status === 'granted') await syncPushToken();
  } catch (err) {
    console.warn('[push] token sync failed', err);
  }
}

/** Group id carried in the notification payload (`data.groupId`), if any. */
export function groupIdFromResponse(response: Notifications.NotificationResponse | null | undefined): string | null {
  const data = response?.notification.request.content.data as Record<string, unknown> | undefined;
  const groupId = data?.groupId;
  return typeof groupId === 'string' && groupId.length > 0 ? groupId : null;
}
