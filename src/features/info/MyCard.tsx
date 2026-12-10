import { useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { updateMyMembership } from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { TextPromptSheet } from '@/components/TextPromptSheet';
import { invalidateGroupViews } from '@/features/group/invalidate';
import { openMemberCard, useMemberCardEnabled } from '@/features/memberCard/memberCard';
import { useAvatarEditor } from '@/features/settings/useAvatarEditor';
import { useSessionStore } from '@/stores/session';
import { onColor, useTheme } from '@/theme';

import { MySettingsSheet } from './MySettingsSheet';

const NICKNAME_MAX = 24;

type Props = {
  group: GroupDetail;
};

/** My card in the Info tab: avatar, role, nickname, streak, "More" (PLAN.md §4.7). */
export function MyCard({ group }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const queryClient = useQueryClient();
  const avatarUrl = useSessionStore((s) => s.user?.avatarUrl ?? null);
  const myId = useSessionStore((s) => s.user?.id);
  const cardEnabled = useMemberCardEnabled();
  const [editingNick, setEditingNick] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const avatarEditor = useAvatarEditor();

  return (
    <Card tone="primarySoft" borderTone="primary" style={styles.card}>
      {avatarEditor.sheet}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('info.editAvatar')}
          onPress={avatarEditor.open}
          disabled={avatarEditor.busy}
        >
          <Avatar uri={avatarUrl} name={group.me.nickname} size={76} ring="accent" />
          <View style={[styles.editBadge, { backgroundColor: colors.accent, borderRadius: radii.pill }]}>
            <AppText variant="label" style={{ color: onColor(colors.accent) }}>
              {avatarEditor.busy ? '…' : t('info.edit')}
            </AppText>
          </View>
        </Pressable>
        <View style={styles.texts}>
          <Chip label={t(`info.roles.${group.me.role}`)} hue="primary" tone="solid" />
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('info.changeNickname')}
            onPress={() => setEditingNick(true)}
            style={styles.nickname}
          >
            <AppText variant="title" numberOfLines={1} style={styles.shrink}>
              {group.me.nickname}
            </AppText>
            <Icon icon={Pencil} size={18} color={colors.highlight} />
          </Pressable>
          <AppText variant="bodyStrong" color="sunText">
            {t('info.streak', { count: group.me.streak })}
          </AppText>
        </View>
      </View>
      {cardEnabled && myId ? (
        <PillButton size="sm" variant="primary" label={t('memberCard.mine')} onPress={() => openMemberCard(group.id, myId)} />
      ) : null}
      <PillButton
        size="sm"
        variant={cardEnabled && myId ? 'soft' : 'primary'}
        label={t('info.more')}
        onPress={() => setMoreOpen(true)}
      />

      <TextPromptSheet
        key={editingNick ? 'open' : 'closed'}
        visible={editingNick}
        title={t('info.changeNickname')}
        initialValue={group.me.nickname}
        maxLength={NICKNAME_MAX}
        onClose={() => setEditingNick(false)}
        onSubmit={async (nickname) => {
          await updateMyMembership(group.id, { nickname });
          invalidateGroupViews(queryClient, group.id);
        }}
      />
      <MySettingsSheet group={group} visible={moreOpen} onClose={() => setMoreOpen(false)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  editBadge: {
    position: 'absolute',
    bottom: -4,
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  texts: {
    flex: 1,
    gap: 4,
  },
  nickname: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shrink: {
    flexShrink: 1,
  },
});
