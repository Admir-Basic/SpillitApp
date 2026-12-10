import { UserPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';

import { InviteBlock } from './InviteBlock';

type Props = {
  group: GroupDetail;
};

/** Voting tab state A — fewer than minActiveMembers (PLAN.md §4.5 A, §3.2). */
export function InactiveState({ group }: Props) {
  const { t } = useTranslation();
  const missing = Math.max(1, group.minActiveMembers - group.memberCount);

  return (
    <View style={styles.wrap}>
      <Card tone="sunSoft" borderTone="sun" style={styles.hero}>
        <IconTile icon={UserPlus} hue="sun" tone="solid" size={72} />
        <AppText variant="title">{t('group.inactive.title', { count: missing })}</AppText>
        <AppText color="text">{t('group.inactive.body', { count: group.memberCount, min: group.minActiveMembers })}</AppText>
      </Card>

      <InviteBlock groupName={group.name} inviteUrl={group.inviteUrl} shortId={group.shortId} showQr={false} />

      <Card>
        <AppText variant="heading">{t('group.inactive.alreadyIn')}</AppText>
        {group.members.map((m) => (
          <View key={m.userId} style={styles.member}>
            <Avatar uri={m.avatarUrl} name={m.nickname} size={40} ring="surface" />
            <AppText variant="bodyStrong">{m.nickname}</AppText>
            {m.role === 'ADMIN' ? <Chip label={t('info.roles.ADMIN')} hue="primary" tone="soft" /> : null}
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 18,
  },
  hero: {
    paddingVertical: 24,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
