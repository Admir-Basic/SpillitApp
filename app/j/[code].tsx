import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { getErrorCode, useErrorMessage } from '@/api/errors';
import {
  getListMyGroupsQueryKey,
  useGetInvitePreview,
  useJoinGroup,
} from '@/api/generated/endpoints/groups/groups';
import { AppText } from '@/components/AppText';
import { AvatarStack } from '@/components/AvatarStack';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { TextField } from '@/components/TextField';
import { RequestSent } from '@/features/join/RequestSent';
import { useSessionStore } from '@/stores/session';

const NICKNAME_MAX = 24;

/** Invite deep link: spillit://j/<code> and https://spillit.app/j/<code> (PLAN.md §4.4). */
export default function InviteScreen() {
  // r = referral code of the member who shared the link (…/j/<code>?r=<code>).
  const { code, r } = useLocalSearchParams<{ code: string; r?: string }>();
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const displayName = useSessionStore((s) => s.user?.displayName ?? '');
  const [nickname, setNickname] = useState(displayName);
  const [requested, setRequested] = useState(false);

  const preview = useGetInvitePreview(code ?? '', { query: { enabled: !!code } });
  const join = useJoinGroup({
    mutation: {
      onSuccess: (res) => {
        void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
        if (res.status === 'JOINED' && res.groupId) {
          router.replace({ pathname: '/push-prompt', params: { groupId: res.groupId } });
        } else {
          setRequested(true);
        }
      },
      onError: (err) => {
        const errCode = getErrorCode(err);
        if (errCode === 'REQUEST_PENDING') setRequested(true);
        if (errCode === 'ALREADY_MEMBER') {
          void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
          router.dismissTo('/');
        }
      },
    },
  });

  // Already a member → go straight to the group.
  const memberGroupId = preview.data?.groupId;
  useEffect(() => {
    if (memberGroupId) router.replace({ pathname: '/group/[id]', params: { id: memberGroupId } });
  }, [memberGroupId]);

  if (requested) {
    return (
      <Screen edges={['bottom']}>
        <RequestSent groupName={preview.data?.name} />
      </Screen>
    );
  }
  if (preview.isPending || memberGroupId) return <LoadingView />;
  if (preview.isError) return <ErrorView error={preview.error} onRetry={() => void preview.refetch()} />;

  const p = preview.data;
  const full = p.memberCount >= p.maxMembers;

  return (
    <Screen edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card tone="primarySoft" borderTone="primary" style={styles.hero}>
            <Chip label={t('join.invitedTo')} hue="pink" tone="solid" />
            <AppText variant="hero">{p.name}</AppText>
            <AvatarStack members={p.members} total={p.memberCount} max={6} size={44} />
            <AppText color="text">{t('join.memberCount', { count: p.memberCount, max: p.maxMembers })}</AppText>
            {p.requireApproval ? <AppText variant="caption">{t('join.needsApproval')}</AppText> : null}
          </Card>

          {full ? (
            <AppText color="danger">{t('errors.GROUP_FULL')}</AppText>
          ) : (
            <TextField
              label={t('join.nicknameLabel')}
              value={nickname}
              onChangeText={setNickname}
              maxLength={NICKNAME_MAX}
              placeholder={t('create.nickname.placeholder')}
            />
          )}
          {join.isError ? <AppText color="danger">{errorMessage(join.error)}</AppText> : null}
        </ScrollView>
        <View style={styles.footer}>
          <PillButton
            label={p.requireApproval ? t('join.sendRequest') : t('join.join')}
            disabled={full || nickname.trim().length === 0}
            loading={join.isPending}
            onPress={() => join.mutate({ data: { inviteCode: code ?? '', nickname: nickname.trim(), ...(r ? { referralCode: r } : {}) } })}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 24,
  },
  hero: {
    gap: 14,
    paddingVertical: 28,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
});
