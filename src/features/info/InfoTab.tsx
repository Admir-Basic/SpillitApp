import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { AwardsSection } from '@/features/awards/AwardsSection';
import { InviteBlock } from '@/features/group/InviteBlock';
import { PhotoRecentSection } from '@/features/photo/PhotoRecentSection';
import { RecapsSection } from '@/features/recap/RecapsSection';
import { ToneSection } from '@/features/tone/ToneSection';
import { useTheme } from '@/theme';

import { GroupNameSection } from './GroupNameSection';
import { GroupSettingsSection } from './GroupSettingsSection';
import { JoinRequestsSection } from './JoinRequestsSection';
import { MembersGrid } from './MembersGrid';
import { MyCard } from './MyCard';

type Props = {
  group: GroupDetail;
  bottomInset: number;
};

/** Info tab (PLAN.md §4.7): … + monthly recaps (§3.4). */
export function InfoTab({ group, bottomInset }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const query = useGetGroup(group.id);
  const isAdmin = group.me.role === 'ADMIN';

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colors.highlight}
          colors={[colors.primary]}
        />
      }
    >
      <GroupNameSection group={group} />
      <MyCard group={group} />
      {isAdmin ? <JoinRequestsSection group={group} /> : null}
      <MembersGrid group={group} />
      <AwardsSection group={group} />
      <RecapsSection group={group} />
      <PhotoRecentSection group={group} />
      {isAdmin ? <GroupSettingsSection group={group} /> : <ToneSection group={group} />}
      <InviteBlock groupName={group.name} inviteUrl={group.inviteUrl} shortId={group.shortId} />
      <AppText variant="caption" center>
        {t('info.adminRule')}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 18,
  },
});
