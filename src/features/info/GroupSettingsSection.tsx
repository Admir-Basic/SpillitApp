import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  getGetGroupQueryKey,
  getListMyGroupsQueryKey,
  useDeleteGroup,
  useRotateGroupInvite,
  useUpdateGroup,
} from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail, UpdateGroupRequest } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { useTimePicker } from '@/components/TimePicker';
import { ToggleRow } from '@/components/ToggleRow';
import { QuestionDaysPicker } from '@/features/create/QuestionDaysPicker';
import { invalidateGroupViews } from '@/features/group/invalidate';
import { DEFAULT_TONE, TonePicker, useToneEnabled } from '@/features/tone/TonePicker';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

import { Section } from './Section';
import { confirmAction, useAlertError } from '@/hooks/useAlertError';

type Props = {
  group: GroupDetail;
};

/** Admin-only group settings (PLAN.md §4.7). */
export function GroupSettingsSection({ group }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const { limits } = useAppConfig();
  const now = useNow(60_000);
  const toneEnabled = useToneEnabled();

  const update = useUpdateGroup({
    mutation: { onSuccess: () => invalidateGroupViews(queryClient, group.id), onError: alertError },
  });
  const rotate = useRotateGroupInvite({
    mutation: { onSuccess: () => invalidateGroupViews(queryClient, group.id), onError: alertError },
  });
  const remove = useDeleteGroup({
    mutation: {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: getGetGroupQueryKey(group.id) });
        void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
        router.dismissTo('/');
      },
      onError: alertError,
    },
  });

  const save = (data: UpdateGroupRequest) => update.mutate({ id: group.id, data });

  const changeableAt = group.dailyTimeChangeableAt ? Date.parse(group.dailyTimeChangeableAt) : null;
  const timeLocked = changeableAt !== null && changeableAt > now;
  const picker = useTimePicker(group.dailyTime, t('info.settings.time'), (dailyTime) => {
    if (dailyTime !== group.dailyTime) save({ dailyTime });
  });

  const timeHint = timeLocked
    ? t('info.settings.timeLocked', {
        date: new Date(changeableAt).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }),
      })
    : limits
      ? t('create.time.note', { count: limits.dailyTimeChangeCooldownDays })
      : undefined;

  const confirmDelete = () =>
    confirmAction({
      title: t('info.settings.deleteTitle', { name: group.name }),
      message: t('info.settings.deleteBody'),
      confirmLabel: t('info.settings.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
      onConfirm: () =>
        confirmAction({
          title: t('info.settings.deleteConfirmTitle'),
          message: t('info.settings.deleteConfirmBody'),
          confirmLabel: t('info.settings.deleteForever'),
          cancelLabel: t('common.cancel'),
          destructive: true,
          onConfirm: () => remove.mutate({ id: group.id }),
        }),
    });

  return (
    <Section title={t('info.settings.title')} hue="sky">
      <Pressable
        accessibilityRole="button"
        disabled={timeLocked || update.isPending}
        onPress={picker.open}
        style={[styles.timeRow, { backgroundColor: colors.skySoft, borderRadius: radii.input, opacity: timeLocked ? 0.6 : 1 }]}
      >
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('info.settings.time')}</AppText>
          {timeHint ? (
            <AppText variant="caption" color="text">
              {timeHint}
            </AppText>
          ) : null}
        </View>
        <AppText variant="title" color="skyText">
          {group.dailyTime}
        </AppText>
      </Pressable>
      {picker.element}

      <View style={styles.days}>
        <AppText variant="bodyStrong">{t('questionDays.title')}</AppText>
        <QuestionDaysPicker
          value={group.questionDays}
          disabled={update.isPending}
          onChange={(questionDays) => save({ questionDays })}
        />
      </View>

      {toneEnabled ? (
        <View style={styles.days}>
          <AppText variant="bodyStrong">{t('tone.title')}</AppText>
          <TonePicker
            value={group.tone ?? DEFAULT_TONE}
            disabled={update.isPending}
            onChange={(tone) => save({ tone })}
          />
        </View>
      ) : null}

      <ToggleRow
        label={t('info.settings.requireApproval')}
        hint={t('info.settings.requireApprovalHint')}
        value={group.requireApproval}
        disabled={update.isPending}
        onValueChange={(requireApproval) => save({ requireApproval })}
      />
      <ToggleRow
        label={t('info.settings.allowAdult')}
        hint={t('info.settings.allowAdultHint')}
        value={group.allowAdult}
        disabled={update.isPending}
        onValueChange={(allowAdult) => save({ allowAdult })}
      />

      <View style={styles.actions}>
        <PillButton
          size="sm"
          variant="soft"
          label={t('info.settings.resetInvite')}
          loading={rotate.isPending}
          onPress={() =>
            confirmAction({
              title: t('info.settings.resetInviteTitle'),
              message: t('info.settings.resetInviteBody'),
              confirmLabel: t('info.settings.resetInvite'),
              cancelLabel: t('common.cancel'),
              onConfirm: () => rotate.mutate({ id: group.id }),
            })
          }
        />
        <PillButton size="sm" variant="danger" label={t('info.settings.delete')} loading={remove.isPending} onPress={confirmDelete} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  flex: {
    flex: 1,
  },
  days: {
    gap: 8,
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
});
