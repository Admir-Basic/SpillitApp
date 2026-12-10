import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { PartyPopper } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';
import { getListMyGroupsQueryKey, useCreateGroup } from '@/api/generated/endpoints/groups/groups';
import type { GroupDetail, QuestionDays, QuestionTone } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { QuestionDaysPicker } from '@/features/create/QuestionDaysPicker';
import { TimeStep } from '@/features/create/TimeStep';
import { InviteBlock } from '@/features/group/InviteBlock';
import { deviceTimezone } from '@/features/session/auth';
import { DEFAULT_TONE, TonePicker, useToneEnabled } from '@/features/tone/TonePicker';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useSessionStore } from '@/stores/session';

const STEPS = ['name', 'nickname', 'time', 'ready'] as const;
const NICKNAME_MAX = 24;
const DEFAULT_TIME = '20:00';

/** Create-group wizard (PLAN.md §4.3). TODO(Faza 6): one-time intro tip + rotating name suggestions. */
export default function CreateGroupScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const { limits } = useAppConfig();
  const displayName = useSessionStore((s) => s.user?.displayName ?? '');

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState(displayName);
  const [dailyTime, setDailyTime] = useState(DEFAULT_TIME);
  const [questionDays, setQuestionDays] = useState<QuestionDays>('EVERY_DAY');
  const [tone, setTone] = useState<QuestionTone>(DEFAULT_TONE);
  const toneEnabled = useToneEnabled();
  const [group, setGroup] = useState<GroupDetail | null>(null);

  const create = useCreateGroup({
    mutation: {
      onSuccess: (created) => {
        setGroup(created);
        setStep(3);
        void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
      },
    },
  });

  const current = STEPS[step];
  const canNext =
    (current === 'name' && name.trim().length > 0) ||
    (current === 'nickname' && nickname.trim().length > 0) ||
    current === 'time';

  const next = () => {
    if (current === 'time') {
      create.mutate({
        data: {
          name: name.trim(),
          nickname: nickname.trim(),
          dailyTime,
          timezone: deviceTimezone(),
          questionDays,
          ...(toneEnabled ? { tone } : {}),
        },
      });
      return;
    }
    setStep((s) => s + 1);
  };

  const finish = () => {
    if (!group) return;
    router.replace({ pathname: '/push-prompt', params: { groupId: group.id } });
  };

  return (
    <Screen edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ProgressBar progress={(step + 1) / STEPS.length} />

          {current === 'name' ? (
            <View style={styles.step}>
              <AppText variant="hero">{t('create.name.title')}</AppText>
              <AppText color="textMuted">{t('create.name.hint')}</AppText>
              <TextField
                value={name}
                onChangeText={setName}
                maxLength={limits?.groupNameMaxLength}
                placeholder={t('create.name.placeholder')}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={() => canNext && next()}
              />
            </View>
          ) : null}

          {current === 'nickname' ? (
            <View style={styles.step}>
              <AppText variant="hero">{t('create.nickname.title')}</AppText>
              <AppText color="textMuted">{t('create.nickname.hint')}</AppText>
              <TextField
                value={nickname}
                onChangeText={setNickname}
                maxLength={NICKNAME_MAX}
                placeholder={t('create.nickname.placeholder')}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={() => canNext && next()}
              />
            </View>
          ) : null}

          {current === 'time' ? (
            <View style={styles.step}>
              <AppText variant="hero">{t('create.time.title')}</AppText>
              <AppText color="textMuted">{t('create.time.hint')}</AppText>
              <TimeStep value={dailyTime} onChange={setDailyTime} />
              <AppText variant="heading">{t('questionDays.title')}</AppText>
              <QuestionDaysPicker value={questionDays} onChange={setQuestionDays} />
              {toneEnabled ? (
                <>
                  <AppText variant="heading">{t('tone.title')}</AppText>
                  <TonePicker value={tone} onChange={setTone} disabled={create.isPending} />
                </>
              ) : null}
              {create.isError ? <AppText color="danger">{errorMessage(create.error)}</AppText> : null}
            </View>
          ) : null}

          {current === 'ready' && group ? (
            <View style={styles.step}>
              <IconTile icon={PartyPopper} hue="pink" size={72} />
              <AppText variant="hero">{t('create.ready.title')}</AppText>
              <AppText color="textMuted">{t('create.ready.body', { count: group.minActiveMembers })}</AppText>
              <InviteBlock groupName={group.name} inviteUrl={group.inviteUrl} shortId={group.shortId} />
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {current === 'ready' ? (
            <PillButton label={t('common.continue')} onPress={finish} />
          ) : (
            <>
              <PillButton
                label={current === 'time' ? t('create.submit') : t('common.next')}
                onPress={next}
                disabled={!canNext}
                loading={create.isPending}
              />
              {step > 0 ? (
                <PillButton variant="ghost" label={t('common.back')} onPress={() => setStep((s) => s - 1)} />
              ) : null}
            </>
          )}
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
  step: {
    gap: 14,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 10,
  },
});
