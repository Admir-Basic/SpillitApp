import { CircleArrowUp } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { Logo } from '@/components/Logo';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useTheme } from '@/theme';

import { hasStorePage, installedVersion, openStorePage } from './store';
import { isUpdateRequired } from './version';

/**
 * Force update (PLAN.md §15 Faza 6): when `GET /v1/config` → `minAppVersion[platform]` is higher than the installed
 * version, a blocking full-screen "Update required" covers the whole app (Android back is swallowed).
 * Never blocks while the config is loading or failed to load. Mounted once in the root layout, above everything.
 */
export function ForceUpdateGate() {
  const { config } = useAppConfig();
  const minimum = config ? (Platform.OS === 'ios' ? config.minAppVersion.ios : config.minAppVersion.android) : null;
  const blocked = isUpdateRequired(installedVersion(), minimum);

  useEffect(() => {
    if (!blocked) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [blocked]);

  if (!blocked) return null;
  return <UpdateRequiredScreen />;
}

function UpdateRequiredScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const version = installedVersion();

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} accessibilityViewIsModal>
      <Screen style={styles.screen}>
        <Logo size={44} />
        <View style={styles.body}>
          <IconTile icon={CircleArrowUp} hue="accent" tone="solid" size={88} />
          <AppText variant="hero" center accessibilityRole="header">
            {t('update.title')}
          </AppText>
          <AppText color="textMuted" center>
            {t('update.body')}
          </AppText>
        </View>
        <View style={styles.actions}>
          {hasStorePage() ? (
            <PillButton
              label={t(Platform.OS === 'ios' ? 'update.openAppStore' : 'update.openPlayStore')}
              onPress={() => void openStorePage()}
            />
          ) : (
            <AppText variant="bodyStrong" center>
              {t('update.manual')}
            </AppText>
          )}
          {version ? (
            <AppText variant="caption" center>
              {t('update.installed', { version })}
            </AppText>
          ) : null}
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    alignItems: 'center',
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    maxWidth: 420,
  },
  actions: {
    alignSelf: 'stretch',
    gap: 12,
  },
});
