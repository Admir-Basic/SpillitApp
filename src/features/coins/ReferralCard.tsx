import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';
import { useGetMyReferrals } from '@/api/generated/endpoints/coins/coins';
import { getGetGroupQueryOptions } from '@/api/generated/endpoints/groups/groups';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import { ProgressBar } from '@/components/ProgressBar';
import { shareInvite } from '@/features/group/InviteBlock';

import { useFormatCoins } from './format';
import { GroupPickerSheet } from './GroupPickerSheet';

type Props = {
  /** Coins screen opened from a group: share that group's link directly. */
  groupId?: string;
  rewardPerFriend: number;
};

/** iOS: a second modal/share sheet right after a sheet closes needs a short delay (CLAUDE.md). */
const MODAL_GAP_MS = 420;

/**
 * Invite friends (PLAN.md §7.1, §7.3): every member's group invite link carries their referral code (`?r=`), so
 * "share" = share a group's invite link. Progress X/N qualified friends → free Premium profile.
 */
export function ReferralCard({ groupId, rewardPerFriend }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const format = useFormatCoins();
  const errorMessage = useErrorMessage();
  const referrals = useGetMyReferrals();
  const [picking, setPicking] = useState(false);
  const [sharing, setSharing] = useState(false);

  const shareGroup = async (id: string) => {
    setSharing(true);
    try {
      const group = await qc.fetchQuery(getGetGroupQueryOptions(id));
      await shareInvite(t, group.name, group.inviteUrl);
    } catch (err) {
      Alert.alert(t('errors.title'), errorMessage(err));
    } finally {
      setSharing(false);
    }
  };

  const data = referrals.data;
  const needed = Math.max(1, data?.neededForPremium ?? 1);
  const qualified = Math.min(data?.qualified ?? 0, needed);

  return (
    <Card tone="primarySoft" borderTone="primary">
      <AppText variant="heading">{t('referral.title')}</AppText>
      <AppText>{t('referral.body', { amount: format(rewardPerFriend), count: needed })}</AppText>

      {data ? (
        <View style={styles.progress}>
          <View style={styles.progressTop}>
            <AppText variant="bodyStrong" style={styles.flex}>
              {t('referral.progress', { count: qualified, total: needed })}
            </AppText>
            {data.pending > 0 ? (
              <AppText variant="label" color="primaryText">
                {t('referral.pending', { count: data.pending })}
              </AppText>
            ) : null}
          </View>
          <ProgressBar progress={qualified / needed} />
          {qualified >= needed ? <AppText color="primaryText">{t('referral.unlocked')}</AppText> : null}
          <AppText variant="caption">{t('referral.code', { code: data.code })}</AppText>
        </View>
      ) : null}

      <PillButton
        variant="primary"
        label={t('referral.share')}
        loading={sharing}
        onPress={() => (groupId ? void shareGroup(groupId) : setPicking(true))}
      />
      <AppText variant="caption">{t('referral.howItCounts')}</AppText>

      <GroupPickerSheet
        visible={picking}
        title={t('referral.pickGroup')}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setPicking(false);
          setTimeout(() => void shareGroup(id), MODAL_GAP_MS);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  progress: {
    gap: 8,
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
});
