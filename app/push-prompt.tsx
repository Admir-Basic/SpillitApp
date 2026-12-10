import { router, useLocalSearchParams } from 'expo-router';
import { BellRing } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LogoMark } from '@/components/Logo';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { LoadingView } from '@/components/StateView';
import { getPushPermission, requestPushPermission } from '@/features/push/push';

/**
 * Push permission explanation, shown right after creating/joining a group (PLAN.md §4.1).
 * Skips itself when permission is already granted or can't be asked again.
 */
export default function PushPromptScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { t } = useTranslation();
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);

  const goToGroup = () => {
    if (groupId) router.replace({ pathname: '/group/[id]', params: { id: groupId } });
    else router.replace('/');
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { status, canAskAgain } = await getPushPermission();
        if (cancelled) return;
        if (status === 'granted') {
          await requestPushPermission(); // registers the token
          goToGroup();
          return;
        }
        if (!canAskAgain) {
          goToGroup();
          return;
        }
      } catch {
        // fall through to the explanation screen
      }
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const allow = async () => {
    setBusy(true);
    await requestPushPermission();
    setBusy(false);
    goToGroup();
  };

  if (checking) return <LoadingView />;

  return (
    <Screen style={styles.screen}>
      <View style={styles.top}>
        {/* Solid sun fill + onColor icon (dark on yellow) — contrast-safe in both themes. */}
        <IconTile icon={BellRing} hue="sun" tone="solid" size={96} />
        <AppText variant="hero">{t('push.title')}</AppText>
        <AppText color="textMuted">{t('push.body')}</AppText>
        <Card style={styles.preview}>
          <View style={styles.previewHead}>
            <LogoMark size={20} />
            <AppText variant="label" color="highlight">
              {t('common.appName')}
            </AppText>
          </View>
          <AppText variant="bodyStrong">{t('push.previewText')}</AppText>
        </Card>
      </View>
      <View style={styles.actions}>
        <PillButton label={t('push.allow')} onPress={() => void allow()} loading={busy} />
        <PillButton variant="ghost" label={t('push.later')} onPress={goToGroup} disabled={busy} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  screen: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    justifyContent: 'space-between',
  },
  top: {
    gap: 16,
    marginTop: 32,
  },
  preview: {
    marginTop: 12,
    gap: 4,
  },
  actions: {
    gap: 12,
  },
});
