import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';
import { getGetMeQueryKey, updateMe } from '@/api/generated/endpoints/me/me';
import { queryClient } from '@/api/queryClient';
import { AppText } from '@/components/AppText';
import { Logo } from '@/components/Logo';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme';

import { completeOnboarding } from './auth';

/** First-run age gate (PLAN.md §4.1, §14.3). Rendered over the navigator until completed. */
export function AgeGate() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const errorMessage = useErrorMessage();
  const [busy, setBusy] = useState<'adult' | 'minor' | null>(null);
  const [error, setError] = useState<unknown>(null);

  const choose = async (isAdult: boolean) => {
    setBusy(isAdult ? 'adult' : 'minor');
    setError(null);
    try {
      const me = await updateMe({ isAdult });
      useSessionStore.getState().setUser(me);
      queryClient.setQueryData(getGetMeQueryKey(), me);
      await completeOnboarding();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
      <Screen style={styles.screen}>
        <View style={styles.top}>
          <Logo size={44} style={styles.logo} />
          <AppText variant="hero">{t('onboarding.title')}</AppText>
          <AppText color="textMuted">{t('onboarding.body')}</AppText>
        </View>
        <View style={styles.actions}>
          {error ? (
            <AppText color="danger" center>
              {errorMessage(error)}
            </AppText>
          ) : null}
          <PillButton
            label={t('onboarding.adult')}
            onPress={() => void choose(true)}
            loading={busy === 'adult'}
            disabled={busy !== null}
          />
          <PillButton
            variant="ghost"
            label={t('onboarding.minor')}
            onPress={() => void choose(false)}
            loading={busy === 'minor'}
            disabled={busy !== null}
          />
          <AppText variant="caption" center>
            {t('onboarding.note')}
          </AppText>
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    marginBottom: 24,
  },
  screen: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    justifyContent: 'space-between',
  },
  top: {
    gap: 16,
    marginTop: 24,
  },
  actions: {
    gap: 12,
  },
});
