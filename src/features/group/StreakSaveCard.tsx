import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Flame } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { getErrorCode } from '@/api/errors';
import { getGetMyCoinsQueryKey } from '@/api/generated/endpoints/coins/coins';
import { useSaveStreak } from '@/api/generated/endpoints/questions/questions';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { showToast } from '@/components/Toast';
import { confirmAction, useAlertError } from '@/hooks/useAlertError';
import { useAppConfig } from '@/hooks/useAppConfig';
import { timeUntil } from '@/lib/time';
import { useTheme } from '@/theme';

import { invalidateGroupViews } from './invalidate';

type Props = {
  group: GroupDetail;
  now: number;
};

/**
 * "Save your streak" (PLAN §7.1): shown while a streak lost at the last close can still be bought back
 * (me.lostStreak / me.streakSaveUntil from the backend). Premium profile: free once a month.
 */
export function StreakSaveCard({ group, now }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const { config } = useAppConfig();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const lost = group.me.lostStreak;
  const until = group.me.streakSaveUntil;
  const free = !!group.me.streakSaveFree;

  const save = useSaveStreak({
    mutation: {
      onSuccess: (r) => {
        showToast(t('group.streakSave.saved', { count: r.streak }));
        invalidateGroupViews(queryClient, group.id);
        void queryClient.invalidateQueries({ queryKey: getGetMyCoinsQueryKey() });
      },
      onError: (err) => {
        if (getErrorCode(err) === 'INSUFFICIENT_COINS') {
          confirmAction({
            title: t('group.streakSave.noCoinsTitle'),
            message: t('group.streakSave.noCoinsBody'),
            confirmLabel: t('group.streakSave.getCoins'),
            cancelLabel: t('common.cancel'),
            onConfirm: () => router.push('/coins'),
          });
          return;
        }
        alertError(err);
      },
    },
  });

  if (!lost || !until || Date.parse(until) <= now) return null;
  const price = config?.prices.streakSave ?? 0;
  const left = timeUntil(until, now);

  const onPress = () =>
    confirmAction({
      title: t('group.streakSave.confirmTitle', { count: lost }),
      message: free ? t('group.streakSave.confirmFree') : t('group.streakSave.confirmBody', { price }),
      confirmLabel: t('group.streakSave.cta'),
      cancelLabel: t('common.cancel'),
      onConfirm: () => save.mutate({ id: group.id }),
    });

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.sunSoft, borderColor: colors.sun, borderRadius: radii.card, boxShadow: shadows.card },
      ]}
    >
      <View style={styles.row}>
        <IconTile icon={Flame} hue="sun" tone="solid" size={48} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{t('group.streakSave.title', { count: lost })}</AppText>
          <AppText variant="caption" color="text">
            {t('group.streakSave.hint', left)}
          </AppText>
        </View>
      </View>
      <PillButton
        size="sm"
        label={free ? t('group.streakSave.ctaFree') : t('group.streakSave.ctaPrice', { price })}
        loading={save.isPending}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 12,
    borderWidth: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
