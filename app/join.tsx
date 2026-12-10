import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { getErrorCode, useErrorMessage } from '@/api/errors';
import { useRequestToJoinGroup } from '@/api/generated/endpoints/groups/groups';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { parseJoinInput } from '@/features/join/parseJoinInput';
import { RequestSent } from '@/features/join/RequestSent';
import { useSessionStore } from '@/stores/session';

const NICKNAME_MAX = 24;

/**
 * Manual join (PLAN.md §4.4): group ID + nickname → join request.
 * A pasted invite link / code is routed to the invite flow instead.
 * TODO(Faza 5): deferred deep link ("Do you have an invite?" + clipboard) after a fresh install.
 */
export default function JoinScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const displayName = useSessionStore((s) => s.user?.displayName ?? '');
  const [input, setInput] = useState('');
  const [nickname, setNickname] = useState(displayName);
  const [requested, setRequested] = useState(false);

  const request = useRequestToJoinGroup({
    mutation: {
      onSuccess: () => setRequested(true),
      onError: (err) => {
        if (getErrorCode(err) === 'REQUEST_PENDING') setRequested(true);
      },
    },
  });

  const parsed = parseJoinInput(input);
  const isInvite = parsed?.kind === 'invite';

  const submit = () => {
    if (!parsed) return;
    if (parsed.kind === 'invite') {
      router.replace({ pathname: '/j/[code]', params: { code: parsed.code, ...(parsed.ref ? { r: parsed.ref } : {}) } });
      return;
    }
    request.mutate({ data: { shortId: parsed.shortId, nickname: nickname.trim() } });
  };

  if (requested) {
    return (
      <Screen edges={['bottom']}>
        <RequestSent />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppText variant="hero">{t('join.manual.title')}</AppText>
          <AppText color="textMuted">{t('join.manual.hint')}</AppText>
          <TextField
            label={t('join.manual.codeLabel')}
            value={input}
            onChangeText={setInput}
            placeholder={t('join.manual.codePlaceholder')}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            showCounter={false}
          />
          {isInvite ? (
            <AppText variant="caption" color="skyText">
              {t('join.manual.inviteDetected')}
            </AppText>
          ) : (
            <TextField
              label={t('join.nicknameLabel')}
              value={nickname}
              onChangeText={setNickname}
              maxLength={NICKNAME_MAX}
              placeholder={t('create.nickname.placeholder')}
            />
          )}
          {request.isError && getErrorCode(request.error) !== 'REQUEST_PENDING' ? (
            <AppText color="danger">{errorMessage(request.error)}</AppText>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          <PillButton
            label={isInvite ? t('join.manual.openInvite') : t('join.sendRequest')}
            onPress={submit}
            disabled={!parsed || (!isInvite && nickname.trim().length === 0)}
            loading={request.isPending}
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
    gap: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
});
