import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  getListJoinRequestsQueryKey,
  useAcceptJoinRequest,
  useListJoinRequests,
  useRejectJoinRequest,
} from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { PillButton } from '@/components/PillButton';
import { invalidateGroupViews } from '@/features/group/invalidate';

import { Section } from './Section';
import { useAlertError } from '@/hooks/useAlertError';

type Props = {
  group: GroupDetail;
};

/** Join requests (admin only) — accept / reject (PLAN.md §4.4, §4.7). */
export function JoinRequestsSection({ group }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const requests = useListJoinRequests(group.id);

  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: getListJoinRequestsQueryKey(group.id) });
    invalidateGroupViews(queryClient, group.id);
  };
  const accept = useAcceptJoinRequest({ mutation: { onSuccess, onError: alertError } });
  const reject = useRejectJoinRequest({ mutation: { onSuccess, onError: alertError } });

  const items = requests.data?.items ?? [];
  if (items.length === 0) return null;

  return (
    <Section title={t('info.requests.title', { count: items.length })} hue="sun">
      {items.map((r) => {
        const busy =
          (accept.isPending && accept.variables?.rid === r.id) || (reject.isPending && reject.variables?.rid === r.id);
        return (
          <View key={r.id} style={styles.row}>
            <Avatar uri={r.avatarUrl} name={r.nickname} size={44} ring="surface" />
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
              {r.nickname}
            </AppText>
            <PillButton
              size="sm"
              label={t('info.requests.accept')}
              disabled={busy}
              onPress={() => accept.mutate({ id: group.id, rid: r.id })}
            />
            <PillButton
              size="sm"
              variant="ghost"
              label={t('info.requests.reject')}
              disabled={busy}
              onPress={() => reject.mutate({ id: group.id, rid: r.id })}
            />
          </View>
        );
      })}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
});
