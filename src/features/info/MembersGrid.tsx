import { useQueryClient } from '@tanstack/react-query';
import { Flame } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRemoveGroupMember, useTransferGroupAdmin } from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail, GroupMemberInfo } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { invalidateGroupViews } from '@/features/group/invalidate';
import { openMemberCard, useMemberCardEnabled } from '@/features/memberCard/memberCard';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { confirmAction, useAlertError } from '@/hooks/useAlertError';
import { useSessionStore } from '@/stores/session';
import { hueFromKey, useTheme } from '@/theme';

import { Section } from './Section';

type Props = {
  group: GroupDetail;
};

/** Modal → modal / alert hand-off needs the first sheet to finish closing (iOS). */
const SHEET_HANDOFF_MS = 420;

/**
 * Members grid (PLAN.md §4.7). Tap a member → sheet with their streak + "View card" (member card, PLAN §3.11);
 * everyone can report others,
 * the admin can also remove a member or hand over the admin role.
 */
export function MembersGrid({ group }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const myId = useSessionStore((s) => s.user?.id);
  const { radii, hue } = useTheme();
  const isAdmin = group.me.role === 'ADMIN';
  const cardEnabled = useMemberCardEnabled();
  const [selected, setSelected] = useState<GroupMemberInfo | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const onSuccess = () => invalidateGroupViews(queryClient, group.id);

  const kick = useRemoveGroupMember({ mutation: { onSuccess, onError: alertError } });
  const transfer = useTransferGroupAdmin({ mutation: { onSuccess, onError: alertError } });

  const handOff = (fn: () => void) => {
    setSelected(null);
    setTimeout(fn, SHEET_HANDOFF_MS);
  };

  const makeAdmin = (m: GroupMemberInfo) =>
    handOff(() =>
      confirmAction({
        title: t('info.members.makeAdminTitle', { name: m.nickname }),
        message: t('info.members.makeAdminBody'),
        confirmLabel: t('info.members.makeAdmin'),
        cancelLabel: t('common.cancel'),
        onConfirm: () => transfer.mutate({ id: group.id, data: { userId: m.userId } }),
      }),
    );

  const remove = (m: GroupMemberInfo) =>
    handOff(() =>
      confirmAction({
        title: t('info.members.removeTitle', { name: m.nickname }),
        confirmLabel: t('info.members.remove'),
        cancelLabel: t('common.cancel'),
        destructive: true,
        onConfirm: () => kick.mutate({ id: group.id, userId: m.userId }),
      }),
    );

  const isMe = selected?.userId === myId;

  return (
    <Section title={t('info.members.title', { count: group.memberCount })} hue="pink">
      <View style={styles.grid}>
        {group.members.map((m) => {
          const tile = hue(hueFromKey(m.userId));
          return (
            <View key={m.userId} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={m.nickname}
                onPress={() => setSelected(m)}
                style={({ pressed }) => [
                  styles.member,
                  { backgroundColor: tile.soft, borderRadius: radii.input, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Avatar uri={m.avatarUrl} name={m.nickname} size={52} ring={m.role === 'ADMIN' ? 'accent' : 'surface'} />
                <AppText variant="bodyStrong" numberOfLines={1} center>
                  {m.nickname}
                </AppText>
                <View style={styles.streak}>
                  <Icon icon={Flame} size={14} color={tile.text} />
                  <AppText variant="label" style={{ color: tile.text }}>
                    {m.streak}
                  </AppText>
                </View>
                {m.role === 'ADMIN' ? (
                  <Chip label={t('info.roles.ADMIN')} hue="primary" tone="solid" style={styles.adminChip} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>

      <Sheet visible={selected !== null} onClose={() => setSelected(null)}>
        {selected ? (
          <>
            <View style={styles.profile}>
              <Avatar
                uri={selected.avatarUrl}
                name={selected.nickname}
                size={88}
                ring={selected.role === 'ADMIN' ? 'accent' : 'surface'}
              />
              <AppText variant="title" center>
                {selected.nickname}
              </AppText>
              <AppText variant="bodyStrong" color="sunText" center>
                {t('info.streak', { count: selected.streak })}
              </AppText>
              <AppText variant="caption" center>
                {isMe ? t('info.members.you') : t(`info.roles.${selected.role}`)}
              </AppText>
            </View>
            {cardEnabled ? (
              <PillButton
                variant="primary"
                label={isMe ? t('memberCard.mine') : t('memberCard.open')}
                onPress={() => {
                  const userId = selected.userId;
                  setSelected(null);
                  openMemberCard(group.id, userId);
                }}
              />
            ) : null}
            {!isMe ? (
              <View style={styles.actions}>
                {isAdmin ? (
                  <>
                    <PillButton variant="soft" label={t('info.members.makeAdmin')} onPress={() => makeAdmin(selected)} />
                    <PillButton variant="danger" label={t('info.members.remove')} onPress={() => remove(selected)} />
                  </>
                ) : null}
                <PillButton
                  variant="ghost"
                  label={t('info.members.report')}
                  onPress={() =>
                    handOff(() => setReportTarget({ type: 'USER', id: selected.userId, name: selected.nickname }))
                  }
                />
              </View>
            ) : null}
          </>
        ) : null}
      </Sheet>

      <ReportSheet
        key={reportTarget?.id ?? 'none'}
        groupId={group.id}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
    rowGap: 8,
  },
  cell: {
    width: '33.33%',
    paddingHorizontal: 4,
  },
  member: {
    alignItems: 'center',
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  adminChip: {
    alignSelf: 'center',
    marginTop: 4,
  },
  profile: {
    alignItems: 'center',
    gap: 6,
  },
  actions: {
    gap: 10,
  },
});
