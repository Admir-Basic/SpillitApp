import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  getGetGroupQueryKey,
  getListMyGroupsQueryKey,
  useRemoveGroupMember,
  useUpdateMyMembership,
} from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail, UpdateMyMembershipRequest } from '@/api/generated/model';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { ToggleRow } from '@/components/ToggleRow';
import { useSessionStore } from '@/stores/session';

import { confirmAction, useAlertError } from '@/hooks/useAlertError';

type Props = {
  group: GroupDetail;
  visible: boolean;
  onClose: () => void;
};

/** "More" — my settings for this group: notifications + leave (PLAN.md §4.7). */
export function MySettingsSheet({ group, visible, onClose }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const myId = useSessionStore((s) => s.user?.id);
  const groupKey = getGetGroupQueryKey(group.id);

  const update = useUpdateMyMembership({
    mutation: {
      onMutate: async ({ data }) => {
        // Optimistic toggle so the switch doesn't jump back while saving.
        await queryClient.cancelQueries({ queryKey: groupKey });
        const prev = queryClient.getQueryData<GroupDetail>(groupKey);
        if (prev) queryClient.setQueryData<GroupDetail>(groupKey, { ...prev, me: { ...prev.me, ...data } });
        return { prev };
      },
      onError: (err, _vars, ctx) => {
        if (ctx?.prev) queryClient.setQueryData(groupKey, ctx.prev);
        alertError(err);
      },
      onSettled: () => void queryClient.invalidateQueries({ queryKey: groupKey }),
    },
  });

  const leave = useRemoveGroupMember({
    mutation: {
      onSuccess: () => {
        onClose();
        queryClient.removeQueries({ queryKey: groupKey });
        void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
        router.dismissTo('/');
      },
      onError: alertError,
    },
  });

  const toggle = (data: UpdateMyMembershipRequest) => update.mutate({ id: group.id, data });

  const confirmLeave = () =>
    confirmAction({
      title: t('info.leave.title', { name: group.name }),
      message: group.me.role === 'ADMIN' ? t('info.leave.adminBody') : t('info.leave.body'),
      confirmLabel: t('info.leave.confirm'),
      cancelLabel: t('common.cancel'),
      destructive: true,
      onConfirm: () => myId && leave.mutate({ id: group.id, userId: myId }),
    });

  return (
    <Sheet visible={visible} onClose={onClose} title={t('info.mySettings')}>
      <View style={styles.list}>
        <ToggleRow
          label={t('info.notify.daily')}
          hint={t('info.notify.dailyHint')}
          value={group.me.notifyDaily}
          onValueChange={(v) => toggle({ notifyDaily: v })}
        />
        <ToggleRow
          label={t('info.notify.chat')}
          hint={t('info.notify.chatHint')}
          value={group.me.notifyChat}
          onValueChange={(v) => toggle({ notifyChat: v })}
        />
        <ToggleRow
          label={t('info.notify.reminders')}
          hint={t('info.notify.remindersHint')}
          value={group.me.notifyReminders}
          onValueChange={(v) => toggle({ notifyReminders: v })}
        />
      </View>
      <PillButton variant="danger" label={t('info.leave.button')} onPress={confirmLeave} loading={leave.isPending} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 4,
  },
});
