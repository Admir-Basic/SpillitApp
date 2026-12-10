import * as Device from 'expo-device';
import { Platform } from 'react-native';

import type { SupportDeviceInfo } from '@/api/generated/model';
import { env } from '@/config/env';
import { appVersion, currentLocale } from '@/features/session/auth';

/** Attached to every new ticket (PLAN.md §10.6): OS + version, device model, app version, app language. */
export function collectDeviceInfo(): SupportDeviceInfo {
  return {
    os: Platform.OS,
    osVersion: Device.osVersion ?? String(Platform.Version),
    model: Device.modelName,
    manufacturer: Device.manufacturer,
    isDevice: Device.isDevice,
    appVersion: appVersion() ?? null,
    appLanguage: currentLocale(),
    appVariant: env.appVariant,
  };
}
