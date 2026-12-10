import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { updateGroup } from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { TextPromptSheet } from '@/components/TextPromptSheet';
import { shareInvite } from '@/features/group/InviteBlock';
import { invalidateGroupViews } from '@/features/group/invalidate';
import { useAppConfig } from '@/hooks/useAppConfig';
import { hueFromKey, useTheme } from '@/theme';

type Props = {
  group: GroupDetail;
};

export function GroupNameSection({ group }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { limits } = useAppConfig();
  const [renaming, setRenaming] = useState(false);
  const { radii, hue, fonts, shadows } = useTheme();
  const groupHue = hue(hueFromKey(group.id));
  const isAdmin = group.me.role === 'ADMIN';
  const initial = [...group.name.trim()][0]?.toUpperCase() ?? '?';

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.tile,
          { backgroundColor: groupHue.fill, borderRadius: radii.card, boxShadow: shadows.glow(groupHue.fill) },
        ]}
      >
        <AppText style={[styles.initial, { color: groupHue.on, fontFamily: fonts.displayExtraBold }]}>{initial}</AppText>
      </View>
      <AppText variant="hero" center>
        {group.name}
      </AppText>
      <AppText variant="caption" center>
        {t('info.memberCount', { count: group.memberCount, max: group.maxMembers })}
      </AppText>
      <View style={styles.row}>
        <PillButton size="sm" label={t('info.addPerson')} onPress={() => void shareInvite(t, group.name, group.inviteUrl)} />
        {isAdmin ? (
          <PillButton size="sm" variant="ghost" label={t('info.rename')} onPress={() => setRenaming(true)} />
        ) : null}
      </View>
      <TextPromptSheet
        key={renaming ? 'open' : 'closed'}
        visible={renaming}
        title={t('info.renameTitle')}
        initialValue={group.name}
        maxLength={limits?.groupNameMaxLength}
        onClose={() => setRenaming(false)}
        onSubmit={async (name) => {
          await updateGroup(group.id, { name });
          invalidateGroupViews(queryClient, group.id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  tile: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  initial: {
    fontSize: 36,
    lineHeight: 44,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
});
